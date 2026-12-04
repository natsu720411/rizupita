"""Weekly read-only Google Search Console / GA4 audit for リズピタ."""
import json, os, sys
from datetime import datetime, timedelta, date
from pathlib import Path
from collections import defaultdict
from urllib.parse import quote
from urllib.request import Request as HttpRequest, urlopen
from urllib.error import HTTPError, URLError
from zoneinfo import ZoneInfo

SITE="https://rizupita.vercel.app/"
HOST="rizupita.vercel.app"
def windows(today=None):
    today=today or datetime.now(ZoneInfo("Asia/Tokyo")).date()
    end=today-timedelta(days=3)
    start=end-timedelta(days=27)
    prev_end=start-timedelta(days=1)
    return ((start,end),(prev_end-timedelta(days=27),prev_end))
def number(x):
    try:return float(x)
    except (ValueError,TypeError):return 0.
def totals(response):
    rows=response.get("rows") or []
    r=rows[0] if rows else {}
    return {k:number(r.get(k)) for k in ("clicks","impressions","ctr","position")}
def indexed(response):
    return {tuple(map(str,row.get("keys") or [])):{k:number(row.get(k)) for k in ("clicks","impressions","ctr","position")}
            for row in response.get("rows") or [] if row.get("keys")}
def candidates(current, previous):
    out=[]
    for keys,now in current.items():
        before=previous.get(keys,{"impressions":0})
        impr=now["impressions"];pos=now["position"]
        if impr<60 or not 5<=pos<=20:continue
        increase=impr-before["impressions"]>=30 and impr>=1.5*max(1,before["impressions"])
        low_ctr=now["ctr"]*100<(2 if pos<=10 else 1)
        if increase or low_ctr:out.append((keys,now,before,"低CTR" if low_ctr else "表示増加"))
    return sorted(out,key=lambda x:-x[1]["impressions"])[:8]
def table(headers, rows):
    return "| "+" | ".join(headers)+" |\n| "+" | ".join(["---"]*len(headers))+" |\n"+"\n".join("| "+" | ".join(map(str,r))+" |" for r in rows)+"\n"
def overview(current,previous):
    return table(["指標","直近28日","前28日"],[
        ["クリック数",round(current["clicks"]),round(previous["clicks"])],
        ["表示回数",round(current["impressions"]),round(previous["impressions"])],
        ["CTR",f'{current["ctr"]*100:.2f}%',f'{previous["ctr"]*100:.2f}%'],
        ["平均掲載順位",f'{current["position"]:.1f}',f'{previous["position"]:.1f}']])
def report_top(current,previous):
    if not current:return "この期間の表示データはありません。\n"
    rows=[]
    for key,val in sorted(current.items(),key=lambda x:-x[1]["impressions"])[:8]:
        before=previous.get(key,{"impressions":0})
        rows.append([" × ".join(key).replace("|","/"),int(val["clicks"]),int(val["impressions"]),int(before["impressions"]),f'{val["ctr"]*100:.1f}%',f'{val["position"]:.1f}'])
    return table(["対象","クリック","直近表示","前期表示","CTR","平均順位"],rows)
def report_candidates(current,previous):
    hits=candidates(current,previous)
    if not hits:return "基準（表示60回以上・平均順位5〜20位・低CTRまたは表示増加）を満たす候補なし。\n"
    return table(["候補","表示","CTR","順位","理由"],[
       [" × ".join(keys).replace("|","/"),int(val["impressions"]),f'{val["ctr"]*100:.1f}%',f'{val["position"]:.1f}',why] for keys,val,old,why in hits])
def api(url,body,token):
    request=HttpRequest(url,data=json.dumps(body).encode(),method="POST",headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"})
    try:
        with urlopen(request,timeout=45) as r:return json.load(r)
    except HTTPError as e:
        # Never log response bodies, URLs, tokens, JSON credentials or private Google data.
        # Google returns a safe machine-readable failure reason, which narrows down
        # a missing API enablement versus property access without exposing secrets.
        import re
        service = "Search Console" if "/webmasters/v3/" in url else "GA4 Data API"
        reason = ""
        try:
            payload = json.loads(e.read().decode("utf-8"))
            problem = payload.get("error", {})
            errors = problem.get("errors") or []
            details = problem.get("details") or []
            candidates = ([problem.get("status")] +
                [item.get("reason") for item in errors if isinstance(item,dict)] +
                [item.get("reason") for item in details if isinstance(item,dict)])
            reason = next((value for value in candidates
                           if isinstance(value,str) and re.fullmatch(r"[A-Za-z][A-Za-z_]{1,63}",value)), "")
        except (ValueError, UnicodeDecodeError, OSError, TypeError, AttributeError):
            pass
        reason_text = f"（コード: {reason}）" if reason else ""
        if service == "Search Console":
            action = "Search Consoleの対象プロパティ、サービスアカウントの閲覧権限、Search Console APIの有効化を確認してください。"
        else:
            action = "GA4のプロパティ閲覧権限とGoogle Analytics Data APIの有効化を確認してください。"
        raise RuntimeError(f"{service} HTTP {e.code}{reason_text}。{action}") from None
    except URLError:
        service = "Search Console" if "/webmasters/v3/" in url else "GA4 Data API"
        raise RuntimeError(f"{service} に接続できませんでした。") from None
def gsc(token,site,period,dimensions):
    url="https://www.googleapis.com/webmasters/v3/sites/"+quote(site,safe="")+"/searchAnalytics/query"
    return api(url,{"startDate":period[0].isoformat(),"endDate":period[1].isoformat(),"dimensions":dimensions,"type":"web","dataState":"final","rowLimit":2000},token)
def authenticate():
    encoded=os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON","").strip()
    if not encoded:raise RuntimeError("GOOGLE_SERVICE_ACCOUNT_JSON がGitHub Secretsに未設定です。設定ガイドを確認してください。")
    try:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        creds=service_account.Credentials.from_service_account_info(json.loads(encoded),scopes=[
            "https://www.googleapis.com/auth/webmasters.readonly"])
        creds.refresh(Request())
        return str(creds.token)
    except Exception:
        raise RuntimeError("Google認証に失敗しました。JSON形式・API有効化・アカウント権限を確認してください。") from None

def main():
    cur,prev=windows()
    token=authenticate()
    whole=(totals(gsc(token,SITE,cur,[])),totals(gsc(token,SITE,prev,[])))
    output=["# リズピタ｜週次SEO点検",f"対象：{cur[0]} ～ {cur[1]}（直近3日を除く28日）",f"比較：{prev[0]} ～ {prev[1]}","参考基準 2026-10-20〜28：58表示・3クリック・平均9.0位（期間が異なるため単純比較不可）",overview(*whole)]
    for label,dims,focus in [
        ("検索語",["query"],["リズム感テスト","リズム感診断 サイト"]),
        ("ページ",["page"],[SITE+"guide/"+p+".html" for p in ("rhythm-training","tap-timing","switchbeat")]),
        ("検索語×ページ",["query","page"],[])]:
        now,old=(indexed(gsc(token,SITE,p,dims)) for p in (cur,prev))
        output.extend(["## "+label,report_top(now,old),report_candidates(now,old)])
        for key in focus:
            val=now.get((key,))
            output.append(key+"："+(f'{val["impressions"]:.0f}表示 / {val["clicks"]:.0f}クリック / CTR {val["ctr"]:.1%} / {val["position"]:.1f}位' if val else "取得行なし（匿名化等の可能性あり）"))
    if whole[0]["impressions"]<150:output.append("表示150未満：少数データのため断定しない。")
    output.append("読み取り専用。改善候補は確認後に提案し、自動編集しない。")
    report="\n\n".join(output)+"\n"
    Path("seo-report.md").write_text(report,encoding="utf-8")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf-8") as f:f.write(report)
if __name__=="__main__":
    try:main()
    except RuntimeError as e:
        print(str(e),file=sys.stderr)
        raise SystemExit(1)
