use serde::Deserialize;

#[derive(Debug, Clone)]
pub(crate) struct Post {
    pub slug: String,
    pub meta: PostMeta,
    pub html: String,
}

#[derive(Debug, Clone, Deserialize)]
pub(crate) struct PostMeta {
    pub title: String,
    pub tags: Vec<String>,
    pub date: String,
}
