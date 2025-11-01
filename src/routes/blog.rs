use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/blog.html")]
struct BlogTemplate {}

pub(crate) async fn blog() -> Result<impl IntoResponse, AppError> {
    let template = BlogTemplate {};

    Ok(Html(template.render()?))
}
