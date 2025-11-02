use askama::Template;
use axum::{
    extract::State,
    http::StatusCode,
    response::{Html, IntoResponse},
};
use tracing::{error, info};

use crate::{AppState, app_error::AppError, repository::blog_repository::BlogRepository};

#[derive(Template)]
#[template(path = "pages/blog.html")]
struct BlogTemplate {}

pub(crate) async fn blog() -> Result<impl IntoResponse, AppError> {
    let template = BlogTemplate {};

    Ok(Html(template.render()?))
}

pub(crate) async fn reload_blog<BR: BlogRepository>(
    State(state): State<AppState<BR>>,
) -> Result<(), StatusCode> {
    info!("Reloading blog posts");

    let mut blog_repository = state.blog_repository.lock().await;
    if let Err(e) = blog_repository.force_refresh().await {
        error!("Could not refresh blog repository: {}", e);
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    Ok(())
}
