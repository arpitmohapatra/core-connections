<?php
get_header();
?>
<main id="main">
	<section class="page-header">
		<div class="container">
			<p class="eyebrow">Page not found</p>
			<h1>We couldn&rsquo;t find that page.</h1>
			<p class="lede">It may have moved when we updated our website.</p>
			<div class="hero__actions cc-u-mt-md">
				<a class="btn btn--primary" href="<?php echo esc_url( cc_core_home_url() ); ?>">Go to the home page</a>
				<a class="btn btn--outline" href="<?php echo esc_url( cc_page_url( 'contact' ) ); ?>">Contact us</a>
			</div>
		</div>
	</section>
</main>
<?php
get_footer();
