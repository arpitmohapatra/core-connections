<?php
/**
 * A blog post.
 */
get_header();
?>
<main id="main">
<?php while ( have_posts() ) : the_post(); ?>
	<section class="page-header">
		<div class="container">
			<p class="eyebrow"><?php echo esc_html( get_the_date() ); ?></p>
			<h1><?php the_title(); ?></h1>
		</div>
	</section>
	<section class="section">
		<div class="container prose post-body">
			<?php the_content(); ?>
		</div>
	</section>
<?php endwhile; ?>
</main>
<?php
get_footer();
