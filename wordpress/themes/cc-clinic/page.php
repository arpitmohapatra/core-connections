<?php
/**
 * A page: the header and footer come from the theme; everything between them
 * is the page's own content, edited in the block editor.
 */
get_header();
?>
<main id="main">
<?php
while ( have_posts() ) {
	the_post();
	the_content();
}
?>
</main>
<?php
get_footer();
