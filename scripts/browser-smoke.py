from playwright.sync_api import sync_playwright, expect
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    t = ctx.new_page()
    errors = []
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.goto(base)
    expect(t.locator('#daily-start')).to_be_visible()
    t.click('#daily-start')
    expect(t.locator('#reset-button')).to_be_visible()
    t.click('#reset-button')
    for mode in 'practice offbeat silence memory switchbeat accent tempo alternate quiz subdivision'.split():
        t.goto(base + '/games/' + mode + '/')
        expect(t.locator('h1')).to_be_visible()
        if mode not in ['quiz', 'subdivision']:
            expect(t.locator('#mode-title')).to_have_text(t.locator('h1').inner_text())
        assert t.evaluate('document.documentElement.scrollWidth <= innerWidth'), mode
    t.goto(base + '/games/alternate/?bpm=180')
    t.click('#adaptive')
    t.click('#mode-start')
    t.wait_for_function("!document.querySelector('[data-side=left]').disabled")
    t.keyboard.press('KeyF')
    t.keyboard.press('KeyJ')
    expect(t.locator('#mode-summary')).to_be_visible(timeout=13000)
    expect(t.locator('#mode-bpm')).to_have_value('170')
    t.goto(base + '/games/tempo/?bpm=180')
    t.click('#mode-start')
    expect(t.locator('#mode-progress')).to_contain_text('216 BPM', timeout=9000)
    expect(t.locator('#mode-summary')).to_be_visible(timeout=10000)
    t.goto(base + '/?duel=33&bpm=180#diagnosis')
    expect(t.locator('#tempo-indicator')).to_have_text('180 BPM')
    t.click('#start-button')
    expect(t.locator('#result-card')).to_be_visible(timeout=14000)
    expect(t.locator('#duel-result')).to_contain_text('友だち 33点')
    t.click('#duel-share')
    assert 'bpm=180' in t.locator('#duel-url').input_value()
    t.evaluate("window.captured=[]; window.addEventListener('rizupita:analytics',e=>captured.push(e.detail.name))")
    t.select_option('#period', '30')
    expect(t.locator('#period-summary')).to_contain_text('1回')
    assert 'growth_period_view' in t.evaluate('window.captured')
    t.click('#recommend-start')
    expect(t.locator('#mode-title')).to_have_text('メトロノーム練習')
    t.goto(base + '/games/practice/?lesson=1&bpm=80')
    t.click('#mode-start')
    t.wait_for_function("!document.querySelector('#mode-pad').disabled")
    for _ in range(5):
        t.locator('#mode-pad').tap()
        t.wait_for_timeout(170)
    expect(t.locator('#lesson-note')).to_contain_text('達成！', timeout=23000)
    t.goto(base)
    expect(t.locator('#course-status')).to_have_text('1 / 7日達成')
    t.wait_for_function('!!navigator.serviceWorker.controller')
    ctx.set_offline(True)
    t.goto(base + '/games/tempo/?bpm=110')
    t.click('#mode-start')
    expect(t.locator('#mode-stop')).to_be_visible()
    t.click('#mode-stop')
    assert not errors, errors
    print('10 game routes, mobile width, alternating input, adaptive BPM, variable tempo, duel, personal practice, monthly summary, course persistence and offline play passed')
    b.close()
