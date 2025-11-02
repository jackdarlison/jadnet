use askama::Template;
use axum::{
    extract::{Form, State},
    response::{Html, IntoResponse},
};
use serde::Deserialize;
use tracing::info;

use crate::{
    AppState, app_error::AppError, models::post::Post, repository::blog_repository::BlogRepository,
};

#[derive(Template)]
#[template(path = "components/post_list.html")]
pub struct PostListTemplate {
    posts: Vec<Post>,
}

#[derive(Deserialize, Debug)]
pub struct PostListForm {
    contains: String,
}

pub async fn post_list<BR: BlogRepository>(
    State(state): State<AppState<BR>>,
    Form(search): Form<PostListForm>,
) -> Result<impl IntoResponse, AppError> {
    info!("Generating post list component");
    let blog_repository = state.blog_repository.lock().await;
    let posts = blog_repository.get_posts().await;
    let posts = posts
        .iter()
        .cloned()
        .filter(|m| {
            m.meta
                .title
                .to_lowercase()
                .contains(&search.contains.to_lowercase())
        })
        .collect();

    let template = PostListTemplate { posts };

    Ok(Html(template.render()?))
}
