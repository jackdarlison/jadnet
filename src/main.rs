use std::{net::SocketAddr, sync::Arc};

use anyhow::{Ok, anyhow};
use axum::{
    Router, middleware,
    routing::{get, post},
};
use tokio::sync::Mutex;
use tracing::info;

use crate::{
    app_error::AppError,
    repository::{blog_repository::BlogRepository, fs_blog_repository::FsBlogRepository},
    routes::{
        blog::{blog, reload_blog},
        components::post_list::post_list,
        home::home,
        layers::{check_admin_auth, check_local_addr},
        post::post_template,
        projects::{
            asteroids::asteroids, cellular_automaton::cellular_automaton, life::life, projects,
        },
    },
};

mod app_error;
mod models;
mod repository;
mod routes;

#[derive(Debug, Clone)]
struct AppState<BR: BlogRepository> {
    blog_repository: Arc<Mutex<BR>>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let log_level = match std::env::var("WEBSITE_LOG_LEVEL")?.to_lowercase().as_str() {
        "debug" => Ok(tracing::Level::DEBUG),
        "warn" => Ok(tracing::Level::WARN),
        "info" => Ok(tracing::Level::INFO),
        "trace" => Ok(tracing::Level::TRACE),
        "error" => Ok(tracing::Level::ERROR),
        _ => Err(anyhow!("Invalid WEBSITE_LOG_LEVEL")),
    }?;

    let subscriber = tracing_subscriber::FmtSubscriber::builder()
        .with_max_level(log_level)
        .finish();
    tracing::subscriber::set_global_default(subscriber).expect("Setting default subscriber failed");

    let blog_repository = FsBlogRepository::new().await?;
    let state = AppState {
        blog_repository: Arc::new(Mutex::new(blog_repository)),
    };

    let admin_router = Router::new()
        .route("/reload_blog", post(reload_blog))
        .layer(middleware::from_fn(check_local_addr))
        .layer(middleware::from_fn(check_admin_auth));

    let hx_router = Router::new().route("/post_list", post(post_list));

    let projects_router = Router::new()
        .route("/", get(projects))
        .route("/asteroids", get(asteroids))
        .route("/cellular_automaton", get(cellular_automaton))
        .route("/life", get(life));

    let router = Router::new()
        .route("/", get(home))
        .route("/blog", get(blog))
        .route("/blog/{slug}", get(post_template))
        .nest("/projects", projects_router)
        .nest("/hx", hx_router)
        .nest("/admin", admin_router)
        .with_state(state)
        .nest_service("/static", tower_http::services::ServeDir::new("static"))
        .nest_service("/content", tower_http::services::ServeDir::new("content"))
        .fallback(async || AppError::NotFound);

    let addr = "0.0.0.0:80";

    info!("Starting server on {addr}");

    let listener = tokio::net::TcpListener::bind(addr).await?;

    axum::serve(
        listener,
        router.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await?;

    Ok(())
}
