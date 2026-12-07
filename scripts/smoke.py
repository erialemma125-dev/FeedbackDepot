"""Run against a local FeedbackDepot instance. Creates two example accounts and three projects."""
import json
import sys
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener
from uuid import UUID, uuid4

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080").rstrip("/") + "/api/v1"


class Client:
    def __init__(self):
        self.opener = build_opener(HTTPCookieProcessor(CookieJar()))

    def call(self, path, expected=200, *, data=None, post=False, csrf=True, form=False):
        headers = {}
        if post and csrf:
            token = self.call("/auth/csrf")
            headers[token["headerName"]] = token["token"]

        if data is not None:
            if form:
                headers["Content-Type"] = "application/x-www-form-urlencoded"
                data = urlencode(data).encode()
            else:
                headers["Content-Type"] = "application/json"
                data = json.dumps(data, ensure_ascii=False).encode()

        request = Request(BASE + path, data=data, headers=headers, method="POST" if post else "GET")
        try:
            response = self.opener.open(request, timeout=10)
        except HTTPError as error:
            response = error
        with response:
            body = response.read()
            if response.status != expected:
                raise AssertionError(f"{request.method} {path}: expected {expected}, got {response.status}: {body!r}")
            return json.loads(body) if body and response.headers.get("Content-Type", "").startswith("application/") else None

    def login(self, account):
        self.call("/auth/login", 204, post=True, data=account, form=True)


def main():
    suffix = uuid4().hex[:12]
    first = {"email": f"owner-{suffix}@example.com", "password": f"{uuid4().hex}-demo"}
    second = {"email": f"other-{suffix}@example.com", "password": f"{uuid4().hex}-demo"}
    developer, other, visitor = Client(), Client(), Client()

    developer.call("/projects", 401)
    developer.call("/auth/register", 403, post=True, csrf=False, data=first)
    developer.call("/auth/register", 201, post=True, data=first)
    developer.call("/auth/register", 409, post=True, data=first)
    developer.call("/auth/login", 401, post=True, form=True, data={**first, "password": "wrong-value"})
    developer.login({**first, "email": first["email"].upper()})
    other.call("/auth/register", 201, post=True, data=second)
    other.login(second)

    def create(client, name):
        return client.call("/projects", 201, post=True, data={"name": name, "description": "测试项目"})

    primary, sibling, third = create(developer, "主项目"), create(developer, "同账号其他项目"), create(other, "另一账号项目")
    folder = f"/projects/{primary['id']}/feedbacks"
    public = f"/public/projects/{primary['slug']}"
    assert len(developer.call("/projects")) == 2
    assert [item["id"] for item in other.call("/projects")] == [third["id"]]
    assert visitor.call(public) == {"name": "主项目", "description": "测试项目"}
    visitor.call("/public/projects/missing", 404)

    payload = {"category": "FEATURE_REQUEST", "title": "批量导出",
               "content": "希望一次下载多个文件。", "contactEmail": "visitor@example.com"}
    visitor.call(public + "/feedbacks", 400, post=True, data={**payload, "title": "   "})
    visitor.call(public + "/feedbacks", 400, post=True, data={**payload, "content": "超" * 5001})
    visitor.call("/public/projects/missing/feedbacks", 404, post=True, data=payload)
    receipt = visitor.call(public + "/feedbacks", 201, post=True, data=payload)["receiptId"]
    UUID(receipt)
    visitor.call(public + "/feedbacks", 201, post=True,
                 data={"category": "BUG", "title": "导出失败", "content": "点击后没有反应"})
    feed = developer.call(folder + "?size=1")
    assert feed["hasNext"] and feed["items"][0]["title"] == "导出失败"
    feed = developer.call(folder + "?page=1&size=1")
    summary = feed["items"][0]
    assert not feed["hasNext"] and summary["receiptId"] == receipt and summary["status"] == "PENDING"
    assert "contactEmail" not in summary and "content" not in summary
    item = developer.call(folder + f"/{summary['id']}")
    assert item["contactEmail"] == payload["contactEmail"] and item["content"] == payload["content"]
    assert developer.call(f"/projects/{sibling['id']}/feedbacks")["items"] == []
    developer.call(f"/projects/{sibling['id']}/feedbacks/{summary['id']}", 404)
    developer.call(folder + "?size=101", 400)
    other.call(folder, 404)
    other.call(folder + f"/{summary['id']}", 404)
    visitor.call(folder, 401)

    developer.call("/auth/logout", 204, post=True)
    developer.call(folder, 401)
    developer.login(first)
    assert developer.call(folder + f"/{summary['id']}")["receiptId"] == receipt
    print(f"PASS: authentication, project ownership, public submission, validation, pagination and privacy (project {primary['id']}).")


if __name__ == "__main__":
    main()
