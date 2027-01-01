"""wizard-os#2017: every item an agent tool returns carries a link that opens exactly that item in the app.
Run: PYTHONPATH=. pytest tests/test_item_links.py"""
from urllib.parse import parse_qs, urlsplit

from tests.test_managed import app, get, tool  # noqa: F401 (app is the fixture)


def place(link, app):
    """The place in the app a link names, as the shell hands it to the page."""
    u = urlsplit(link)
    q = parse_qs(u.query)
    assert u.path == '/wizard-os-home/' and q['open'] == [app], link
    assert not set(q['page'][0]) & set(' \\'), 'the shell refuses a place with a space: ' + link
    return q['page'][0]


def test_every_title_an_agent_gets_links_to_it(app):  # noqa: F811
    base, _ = app
    made = tool(base, "cinequeue_add", text="Stalker 1979, Heat 1995")["added"]
    links = {m["id"]: m["link"] for m in made}
    assert {i: place(link, "movies") for i, link in links.items()} == {i: "#movie=" + i for i in links}
    assert {m["id"]: m["link"] for m in tool(base, "cinequeue_list")["movies"]} == links
    one = made[0]["id"]
    assert tool(base, "cinequeue_get", id=one)["movie"]["link"] == links[one]
    assert tool(base, "cinequeue_mark_watched", id=one)["movie"]["link"] == links[one]
    assert [h["link"] for h in tool(base, "cinequeue_history")["history"]] == [links[one]]
    assert "link" not in tool(base, "cinequeue_archive", id=one, archived=True)["movie"], "an archived title has no page"
    assert all("link" not in h for h in tool(base, "cinequeue_history")["history"]), "nor has its history row"
    assert all("link" not in m for m in get(f"{base}/api/movies")[1]["movies"]), "the app's own API is unchanged"
