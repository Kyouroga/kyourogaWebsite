UPDATE blog_posts
SET status = 'pending_review', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE status = 'draft';