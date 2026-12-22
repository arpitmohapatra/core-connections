<?php
if ( cc_is_pessary() ) {
	get_template_part( 'parts/footer', 'pessary' );
} else {
	get_template_part( 'parts/footer', 'core' );
}
wp_footer();
?>
</body>
</html>
