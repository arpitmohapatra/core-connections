<?php
/**
 * Fallback for blog listings and archives, in the Core Connections style.
 */
get_header();
?>
<main id="main">
	<section class="page-header">
		<div class="container">
			<p class="eyebrow">Blog</p>
			<h1><?php echo esc_html( is_home() ? 'News & articles' : wp_strip_all_tags( get_the_archive_title() ) ); ?></h1>
		</div>
	</section>
	<section class="section">
		<div class="container prose">
			<?php if ( have_posts() ) : ?>
				<?php while ( have_posts() ) : the_post(); ?>
					<article class="post-summary">
						<h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
						<p class="eyebrow"><?php echo esc_html( get_the_date() ); ?></p>
						<?php the_excerpt(); ?>
					</article>
				<?php endwhile; ?>
				<?php the_posts_pagination(); ?>
			<?php else : ?>
				<p>Nothing here yet.</p>
			<?php endif; ?>
		</div>
	</section>
</main>
<?php
get_footer();
