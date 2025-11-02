use crate::models::post::Post;

pub trait BlogRepository: Clone + Send + Sync + 'static {
    /// Get all posts
    fn get_posts(&self) -> impl Future<Output = &[Post]> + Send;
    /// Get a post by its url slug
    fn get_post_by_slug(&self, slug: String) -> impl Future<Output = Option<&Post>> + Send;
    /// Force refresh posts
    fn force_refresh(&mut self) -> impl Future<Output = anyhow::Result<()>> + Send;
}
