use std::path::Path;

use anyhow::anyhow;
use axum::{
    Router,
    http::{HeaderValue, header},
    routing::get,
};
use tower_http::{
    compression::CompressionLayer, services::ServeDir, set_header::SetResponseHeaderLayer,
};

use crate::{
    app_error::AppError,
    routes::{
        home::home,
        projects::{
            asteroids::asteroids, cellular_automaton::cellular_automaton, life::life, projects,
        },
    },
};

mod app_error;
mod routes;

/// Build the full application router, serving static assets from `static_dir`.
pub fn app(static_dir: impl AsRef<Path>) -> Router {
    let projects_router = Router::new()
        .route("/", get(projects))
        .route("/asteroids", get(asteroids))
        .route("/cellular_automaton", get(cellular_automaton))
        .route("/life", get(life));

    // Serves `<file>.br` / `<file>.gz` when present and accepted (built in the dockerfile).
    // Asset names aren't fingerprinted, so browsers must revalidate (cheap 304 via Last-Modified)
    // rather than cache blindly, otherwise a deploy could pair new HTML with stale CSS/wasm.
    let static_router = Router::new()
        .fallback_service(
            ServeDir::new(static_dir.as_ref())
                .precompressed_br()
                .precompressed_gzip(),
        )
        .layer(SetResponseHeaderLayer::overriding(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, no-cache"),
        ))
        // ServeDir doesn't add this for precompressed files; caches need it to key on encoding.
        .layer(SetResponseHeaderLayer::if_not_present(
            header::VARY,
            HeaderValue::from_static("accept-encoding"),
        ));

    Router::new()
        .route("/", get(home))
        .nest("/projects", projects_router)
        .nest("/static", static_router)
        .fallback(async || AppError::NotFound)
        // Compresses pages and anything without a precompressed variant.
        // Responses that are already encoded are left untouched.
        .layer(CompressionLayer::new())
}

/// Parse a `WEBSITE_LOG_LEVEL` value (case-insensitive).
pub fn parse_log_level(level: &str) -> anyhow::Result<tracing::Level> {
    match level.to_lowercase().as_str() {
        "trace" => Ok(tracing::Level::TRACE),
        "debug" => Ok(tracing::Level::DEBUG),
        "info" => Ok(tracing::Level::INFO),
        "warn" => Ok(tracing::Level::WARN),
        "error" => Ok(tracing::Level::ERROR),
        _ => Err(anyhow!("Invalid WEBSITE_LOG_LEVEL: {level}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_every_level() {
        assert_eq!(parse_log_level("trace").unwrap(), tracing::Level::TRACE);
        assert_eq!(parse_log_level("debug").unwrap(), tracing::Level::DEBUG);
        assert_eq!(parse_log_level("info").unwrap(), tracing::Level::INFO);
        assert_eq!(parse_log_level("warn").unwrap(), tracing::Level::WARN);
        assert_eq!(parse_log_level("error").unwrap(), tracing::Level::ERROR);
    }

    #[test]
    fn log_level_is_case_insensitive() {
        assert_eq!(parse_log_level("WARN").unwrap(), tracing::Level::WARN);
        assert_eq!(parse_log_level("Info").unwrap(), tracing::Level::INFO);
    }

    #[test]
    fn rejects_unknown_log_level() {
        assert!(parse_log_level("verbose").is_err());
        assert!(parse_log_level("").is_err());
    }
}
