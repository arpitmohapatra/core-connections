<a class="skip-link" href="#main">Skip to content</a>

<?php if ( cc_opt( 'ribbon_on' ) ) : ?>
<div class="opc-ribbon" role="region" aria-label="Ottawa Pessary Clinic">
	<p><?php echo esc_html( cc_opt( 'ribbon_text' ) ); ?> <a href="<?php echo esc_url( cc_pessary_url() ); ?>"><?php echo esc_html( cc_opt( 'ribbon_link' ) ); ?> <span aria-hidden="true">&rarr;</span></a></p>
</div>
<?php endif; ?>
<header class="site-header">
	<nav class="nav container" aria-label="Primary">
		<a class="nav__brand" href="<?php echo esc_url( cc_core_home_url() ); ?>">
			<img class="brand-logo" data-motion="hover" src="<?php echo esc_url( cc_asset( 'images/logo-horizontal.svg' ) ); ?>" alt="Core Connections Physiotherapy" width="187" height="36">
		</a>
		<button class="nav__toggle" aria-expanded="false" aria-controls="nav-menu">
			<span class="sr-only">Menu</span>
			<span class="nav__toggle-bar"></span>
		</button>
		<ul class="nav__menu" id="nav-menu">
			<?php cc_menu_items( 'core-primary' ); ?>
			<li><a class="btn btn--primary" href="<?php echo esc_url( cc_opt( 'booking_url' ) ); ?>" target="_blank" rel="noopener">Book Now</a></li>
		</ul>
	</nav>
</header>
