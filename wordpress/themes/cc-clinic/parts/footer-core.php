<footer class="site-footer">
	<div class="container footer-grid">
		<div class="footer-brand">
			<img class="brand-logo brand-logo--reverse" src="<?php echo esc_url( cc_asset( 'images/logo-horizontal-reverse.svg' ) ); ?>" alt="Core Connections Physiotherapy" width="187" height="36">
			<p class="footer-brand__blurb"><?php echo esc_html( cc_opt( 'footer_blurb' ) ); ?></p>
			<p class="footer-brand__opc"><a href="<?php echo esc_url( cc_pessary_url() ); ?>">Ottawa Pessary Clinic &rarr;</a></p>
		</div>
		<div>
			<p class="footer-grid__label">Explore</p>
			<ul>
				<?php cc_menu_items( 'core-footer' ); ?>
			</ul>
		</div>
		<div>
			<p class="footer-grid__label">Visit Us</p>
			<ul>
				<li><a href="<?php echo esc_url( cc_opt( 'maps_url' ) ); ?>" target="_blank" rel="noopener"><?php echo esc_html( cc_address() ); ?></a></li>
				<li><a href="<?php echo esc_attr( cc_tel() ); ?>"><?php echo esc_html( cc_opt( 'phone' ) ); ?></a></li>
				<li><a href="mailto:<?php echo esc_attr( cc_opt( 'email' ) ); ?>"><?php echo esc_html( cc_opt( 'email' ) ); ?></a></li>
			</ul>
			<div class="social">
				<?php if ( cc_opt( 'instagram' ) ) : ?><a href="<?php echo esc_url( cc_opt( 'instagram' ) ); ?>" target="_blank" rel="noopener" aria-label="Instagram"><?php echo cc_icon( 'instagram' ); // phpcs:ignore ?></a><?php endif; ?>
				<?php if ( cc_opt( 'facebook' ) ) : ?><a href="<?php echo esc_url( cc_opt( 'facebook' ) ); ?>" target="_blank" rel="noopener" aria-label="Facebook"><?php echo cc_icon( 'facebook' ); // phpcs:ignore ?></a><?php endif; ?>
			</div>
		</div>
	</div>
	<div class="container footer-bottom">
		<span>&copy; <?php echo esc_html( wp_date( 'Y' ) ); ?> Core Connections Physiotherapy</span>
		<span>Reception hours: <?php echo esc_html( cc_opt( 'hours' ) ); ?></span>
	</div>
</footer>
