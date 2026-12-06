//! Route-level tests: requests go through the full router in memory (no network).

use std::{fs, path::Path};

use axum::{
    Router,
    body::{Body, Bytes},
    http::{HeaderMap, Method, Request, StatusCode, header},
};
use http_body_util::BodyExt;
use tempfile::TempDir;
use tower::ServiceExt;

struct TestResponse {
    status: StatusCode,
    headers: HeaderMap,
    body: Bytes,
}

impl TestResponse {
    fn header(&self, name: header::HeaderName) -> Option<&str> {
        self.headers.get(name).map(|v| v.to_str().unwrap())
    }

    fn text(&self) -> String {
        String::from_utf8(self.body.to_vec()).expect("body is not utf-8")
    }
}

async fn send(app: Router, request: Request<Body>) -> TestResponse {
    let response = app.oneshot(request).await.unwrap();
    let status = response.status();
    let headers = response.headers().clone();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    TestResponse {
        status,
        headers,
        body,
    }
}

fn get(uri: &str) -> Request<Body> {
    Request::get(uri).body(Body::empty()).unwrap()
}

fn get_with(uri: &str, name: header::HeaderName, value: &str) -> Request<Body> {
    Request::get(uri)
        .header(name, value)
        .body(Body::empty())
        .unwrap()
}

/// App serving the real `static/` directory from the repo.
fn repo_app() -> Router {
    jadnet::app(Path::new(env!("CARGO_MANIFEST_DIR")).join("static"))
}

/// App serving a temp dir with a known asset plus precompressed variants.
fn fixture_app() -> (TempDir, Router) {
    let dir = tempfile::tempdir().unwrap();
    // Large enough that on-the-fly compression would kick in if it were used.
    let original = "console.log('original');\n".repeat(20);
    fs::write(dir.path().join("app.js"), &original).unwrap();
    fs::write(dir.path().join("app.js.br"), "brotli-variant").unwrap();
    fs::write(dir.path().join("app.js.gz"), "gzip-variant").unwrap();
    fs::write(dir.path().join("plain.js"), &original).unwrap();
    let app = jadnet::app(dir.path());
    (dir, app)
}

// --- Pages ---------------------------------------------------------------

#[tokio::test]
async fn pages_render() {
    let pages = [
        ("/", "Jack Darlison"),
        ("/projects", "Projects"),
        ("/projects/asteroids", "Asteroids"),
        ("/projects/cellular_automaton", "Cellular Automaton"),
        ("/projects/life", "Game of Life"),
    ];

    for (uri, expected) in pages {
        let res = send(repo_app(), get(uri)).await;
        assert_eq!(res.status, StatusCode::OK, "{uri}");
        assert!(
            res.header(header::CONTENT_TYPE)
                .unwrap()
                .starts_with("text/html"),
            "{uri} content type"
        );
        assert!(
            res.text().contains(expected),
            "{uri} should mention {expected}"
        );
    }
}

#[tokio::test]
async fn project_pages_load_their_wasm() {
    let games = [
        ("/projects/asteroids", "/static/asteroids-wasm.wasm"),
        (
            "/projects/cellular_automaton",
            "/static/cellular-automaton.wasm",
        ),
        ("/projects/life", "/static/life.wasm"),
    ];

    for (page, wasm) in games {
        let html = send(repo_app(), get(page)).await.text();
        assert!(html.contains(wasm), "{page} should load {wasm}");

        let res = send(repo_app(), get(wasm)).await;
        assert_eq!(res.status, StatusCode::OK, "{wasm}");
        assert_eq!(res.header(header::CONTENT_TYPE), Some("application/wasm"));
    }
}

#[tokio::test]
async fn navigation_has_no_blog() {
    let html = send(repo_app(), get("/")).await.text();
    assert!(html.contains(r#"href="/projects""#));
    assert!(!html.to_lowercase().contains("blog"));
}

#[tokio::test]
async fn projects_has_no_placeholder_cards() {
    let html = send(repo_app(), get("/projects"))
        .await
        .text()
        .to_lowercase();
    assert!(!html.contains("come back later"));
    assert!(!html.contains("coming soon"));
}

// --- Errors --------------------------------------------------------------

#[tokio::test]
async fn unknown_route_is_a_404_page() {
    let res = send(repo_app(), get("/does-not-exist")).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    assert!(
        res.header(header::CONTENT_TYPE)
            .unwrap()
            .starts_with("text/html")
    );
    assert!(res.text().contains("There is nothing here"));
}

#[tokio::test]
async fn removed_blog_routes_are_gone() {
    let requests = [
        (Method::GET, "/blog"),
        (Method::GET, "/blog/example"),
        (Method::POST, "/hx/post_list"),
        (Method::POST, "/admin/reload_blog"),
        (Method::GET, "/content/example/body.md"),
    ];

    for (method, uri) in requests {
        let req = Request::builder()
            .method(method.clone())
            .uri(uri)
            .body(Body::empty())
            .unwrap();
        let res = send(repo_app(), req).await;
        assert_eq!(res.status, StatusCode::NOT_FOUND, "{method} {uri}");
    }
}

#[tokio::test]
async fn missing_static_file_is_404() {
    let res = send(repo_app(), get("/static/nope.js")).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
}

// --- Static assets & caching ---------------------------------------------

#[tokio::test]
async fn static_assets_revalidate_and_vary_on_encoding() {
    let res = send(repo_app(), get("/static/key_controls.js")).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.header(header::CACHE_CONTROL), Some("public, no-cache"));
    assert_eq!(res.header(header::VARY), Some("accept-encoding"));
    assert!(res.header(header::LAST_MODIFIED).is_some());
}

#[tokio::test]
async fn unchanged_static_asset_returns_304() {
    let first = send(repo_app(), get("/static/key_controls.js")).await;
    let last_modified = first.header(header::LAST_MODIFIED).unwrap();

    let res = send(
        repo_app(),
        get_with(
            "/static/key_controls.js",
            header::IF_MODIFIED_SINCE,
            last_modified,
        ),
    )
    .await;
    assert_eq!(res.status, StatusCode::NOT_MODIFIED);
    assert!(res.body.is_empty());
}

// --- Compression ---------------------------------------------------------

#[tokio::test]
async fn serves_precompressed_brotli_when_accepted() {
    let (_dir, app) = fixture_app();
    let res = send(
        app,
        get_with("/static/app.js", header::ACCEPT_ENCODING, "gzip, br"),
    )
    .await;

    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.header(header::CONTENT_ENCODING), Some("br"));
    assert_eq!(res.text(), "brotli-variant");
    assert_eq!(res.header(header::VARY), Some("accept-encoding"));
    assert!(
        res.header(header::CONTENT_TYPE)
            .unwrap()
            .contains("javascript")
    );
}

#[tokio::test]
async fn serves_precompressed_gzip_when_only_gzip_accepted() {
    let (_dir, app) = fixture_app();
    let res = send(
        app,
        get_with("/static/app.js", header::ACCEPT_ENCODING, "gzip"),
    )
    .await;

    assert_eq!(res.header(header::CONTENT_ENCODING), Some("gzip"));
    assert_eq!(res.text(), "gzip-variant");
}

#[tokio::test]
async fn serves_original_without_accept_encoding() {
    let (_dir, app) = fixture_app();
    let res = send(app, get("/static/app.js")).await;

    assert_eq!(res.header(header::CONTENT_ENCODING), None);
    assert!(res.text().starts_with("console.log('original');"));
}

#[tokio::test]
async fn compresses_on_the_fly_without_precompressed_variant() {
    let (_dir, app) = fixture_app();
    let res = send(
        app,
        get_with("/static/plain.js", header::ACCEPT_ENCODING, "br"),
    )
    .await;

    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.header(header::CONTENT_ENCODING), Some("br"));
    // The repetitive fixture compresses far below its 500 byte original.
    assert!(!res.body.is_empty() && res.body.len() < 100);
}

#[tokio::test]
async fn pages_are_compressed_when_accepted() {
    let res = send(repo_app(), get_with("/", header::ACCEPT_ENCODING, "gzip")).await;

    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.header(header::CONTENT_ENCODING), Some("gzip"));
    assert!(
        res.header(header::VARY)
            .unwrap()
            .contains("accept-encoding")
    );
}

#[tokio::test]
async fn error_pages_are_compressed_and_keep_their_status() {
    let res = send(repo_app(), get_with("/nope", header::ACCEPT_ENCODING, "br")).await;

    assert_eq!(res.status, StatusCode::NOT_FOUND);
    assert_eq!(res.header(header::CONTENT_ENCODING), Some("br"));
}
