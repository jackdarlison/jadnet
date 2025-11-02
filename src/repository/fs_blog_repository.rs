use std::path::PathBuf;

use tokio::fs;
use tracing::info;

use crate::{
    models::post::{Post, PostMeta},
    repository::blog_repository::BlogRepository,
};

#[derive(Debug, Clone)]
pub(crate) struct FsBlogRepository {
    posts: Vec<Post>,
}

impl BlogRepository for FsBlogRepository {
    async fn get_posts(&self) -> &[Post] {
        &self.posts
    }

    async fn get_post_by_slug(&self, slug: String) -> Option<&Post> {
        self.posts.iter().find(|p| p.slug == slug)
    }

    async fn force_refresh(&mut self) -> anyhow::Result<()> {
        self.load_posts().await
    }
}

impl FsBlogRepository {
    pub async fn new() -> anyhow::Result<Self> {
        let mut this = FsBlogRepository { posts: vec![] };
        this.load_posts().await?;
        Ok(this)
    }

    async fn load_posts(&mut self) -> anyhow::Result<()> {
        info!("Loading posts from file system");
        let mut posts = vec![];

        let mut entries = fs::read_dir("content").await?;
        while let Some(entry) = entries.next_entry().await? {
            if entry.file_type().await?.is_dir()
                && let Ok(post) = self.get_post_from_fs(&entry.path()).await
            {
                posts.push(post);
            }
        }

        self.posts = posts;

        Ok(())
    }

    async fn get_post_from_fs(&mut self, path: &PathBuf) -> anyhow::Result<Post> {
        info!("Fetching post at {}", path.to_str().unwrap());
        let slug = path
            .file_name()
            .expect("Cannot get file name")
            .to_string_lossy()
            .to_string();

        let meta_path = path.join("metadata.json");
        let meta: PostMeta = serde_json::from_str(&fs::read_to_string(meta_path).await?)?;

        let body_path = path.join("body.md");
        let body_str = fs::read_to_string(body_path).await?;
        let html = markdown::to_html(&body_str);

        info!("Successfully created {} with slug {}", meta.title, slug);

        Ok(Post { slug, meta, html })
    }
}
