use askama::Template;
use axum::{
    extract::{Path, State},
    response::{Html, IntoResponse},
};
use tracing::info;

use crate::{
    AppState, app_error::AppError, models::post::Post, repository::blog_repository::BlogRepository,
};

#[derive(Template)]
#[template(path = "pages/post.html")]
struct PostTemplate {
    post: Post,
}

pub(crate) async fn post_template<BR: BlogRepository>(
    State(state): State<AppState<BR>>,
    Path(slug): Path<String>,
) -> Result<impl IntoResponse, AppError> {
    info!("Loading post template for {}", slug);
    let blog_repository = state.blog_repository.lock().await;
    let post = blog_repository
        .get_post_by_slug(slug)
        .await
        .ok_or_else(|| AppError::NotFound)?;

    let template = PostTemplate { post: post.clone() };

    Ok(Html(template.render()?))
}
