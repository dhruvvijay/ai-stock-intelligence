"""Browser regression checks for the disposable StockAI test service."""
import os
import re
from uuid import uuid4

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:3102"


def account_test(browser, block_cookies, playwright):
    context = browser.new_context()
    page = context.new_page()
    context.route("https://**/*", lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def strip_cookie(route):
        isolated = playwright.request.new_context()
        response = isolated.fetch(route.request)
        headers = {k: v for k, v in response.headers.items()
                   if k not in ("set-cookie", "content-encoding", "content-length")}
        route.fulfill(status=response.status, body=response.body(), headers=headers)
        isolated.dispose()

    if block_cookies:
        context.route("**/api/account", strip_cookie)
    email = f"{uuid4()}@example.com"
    password = str(uuid4())

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def login(register):
        if register:
            button("Create account").click()
            page.get_by_label("Name", exact=True).fill("Test account")
        page.get_by_label("Email address", exact=True).fill(email)
        page.get_by_label("Password", exact=True).fill(password)
        button("Create account" if register else "Sign in").click()
        page.wait_for_url(BASE + "/")
        button("Account menu").wait_for()
        page.reload()
        button("Account menu").wait_for()
        if block_cookies:
            assert not context.cookies()

    def logout():
        button("Account menu").click()
        button("Sign Out").click()
        page.wait_for_url(BASE + "/login")

    page.goto(BASE + "/portfolio")
    page.wait_for_url(BASE + "/login")
    login(True)
    page.goto(BASE + "/portfolio")
    button("Add Stock").click()
    for placeholder, value in [("e.g. RELIANCE", "TCS"), ("50", "5"), ("2500", "100")]:
        page.get_by_placeholder(placeholder, exact=True).fill(value)
    button("Add").click()
    sell = page.get_by_role("button", name=re.compile("sell", re.I))
    sell.wait_for()
    if not block_cookies:
        other = context.new_page()
        other.goto(BASE + "/bookmarks")
        other.locator("h1").first.wait_for()
    logout()
    if not block_cookies:
        other.wait_for_url(BASE + "/login")
        other.close()
    login(False)
    page.goto(BASE + "/portfolio")
    sell.wait_for()
    page.set_viewport_size({"width": 390, "height": 844})
    for path in ("settings", "ledger", "portfolio"):
        page.goto(BASE + "/" + path)
        page.locator("h1").first.wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), path
    logout()
    assert not errors, errors
    context.close()
    print("Passed", "blocked cookies" if block_cookies else "normal cookies")


if __name__ == "__main__":
    if os.getenv("TEST_DISPOSABLE_DB") != "yes":
        raise SystemExit("Start a disposable instance and set TEST_DISPOSABLE_DB=yes")
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for blocked in (False, True):
            account_test(chromium, blocked, playwright)
        chromium.close()
