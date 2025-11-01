pub mod asteroids;
pub mod cellular_automaton;
pub mod life;

use askama::Template;
use axum::response::{Html, IntoResponse};

use crate::app_error::AppError;

#[derive(Template)]
#[template(path = "pages/projects.html")]
struct ProjectsTemplate {}

pub(crate) async fn projects() -> Result<impl IntoResponse, AppError> {
    Ok(Html(ProjectsTemplate {}.render()?))
}
