<?php
/**
 * Menus. Staff edit them in Appearance → Menus; until a menu is assigned to a
 * location, the theme shows the links the design shipped with.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Link to a page by path, falling back to a pretty URL if the page is missing. */
function cc_page_url( $path ) {
	$frag = '';
	if ( false !== strpos( $path, '#' ) ) {
		list( $path, $frag ) = explode( '#', $path, 2 );
		$frag = '#' . $frag;
	}
	$page = get_page_by_path( trim( $path, '/' ) );
	$url  = $page ? get_permalink( $page ) : home_url( '/' . trim( $path, '/' ) . '/' );
	return $url . $frag;
}

/** Default links per menu location: [label, page path]. */
function cc_default_menu( $location ) {
	$menus = array(
		'core-primary'    => array(
			array( 'About', 'about' ),
			array( 'Services', 'services' ),
			array( 'Conditions', 'conditions' ),
			array( 'Contact', 'contact' ),
		),
		'core-footer'     => array(
			array( 'About', 'about' ),
			array( 'Team', 'about#team' ),
			array( 'Services', 'services' ),
			array( 'Conditions We Treat', 'conditions' ),
			array( 'Blog', 'blog' ),
			array( 'Our Approach', 'approach' ),
			array( 'Telehealth', 'telehealth' ),
			array( 'Fees', 'fees' ),
			array( 'Directions, Parking & Accessibility', 'directions' ),
			array( 'Employment & Mentorship', 'careers' ),
			array( 'Clinic Policies', 'policies' ),
			array( 'Contact', 'contact' ),
		),
		'pessary-primary' => array(
			array( 'Home', 'pessary' ),
			array( 'About Us', 'pessary/about' ),
			array( 'Team', 'pessary/team' ),
			array( 'Conditions', 'pessary/conditions' ),
			array( 'Pessaries', 'pessary/pessaries' ),
			array( 'Fitting Process', 'pessary/fitting' ),
			array( 'Referrals', 'pessary/referrals' ),
			array( 'Mentorship & Employment', 'pessary/careers' ),
			array( 'FAQs', 'pessary/faq' ),
			array( 'Contact Us', 'pessary/contact' ),
		),
	);
	$menus['pessary-footer']   = $menus['pessary-primary'];
	$menus['pessary-footer'][] = array( 'Core Connections Physiotherapy', 'home' );
	return isset( $menus[ $location ] ) ? $menus[ $location ] : array();
}

/**
 * Print <li> items for a menu location: the assigned WordPress menu, or the
 * defaults. Marks the current page with aria-current.
 */
function cc_menu_items( $location ) {
	$items     = array();
	$locations = get_nav_menu_locations();
	if ( ! empty( $locations[ $location ] ) ) {
		$menu_items = wp_get_nav_menu_items( $locations[ $location ] );
		if ( $menu_items ) {
			foreach ( $menu_items as $item ) {
				if ( 0 === (int) $item->menu_item_parent ) {
					$items[] = array( $item->title, $item->url );
				}
			}
		}
	}
	if ( ! $items ) {
		foreach ( cc_default_menu( $location ) as $link ) {
			$items[] = array( $link[0], cc_page_url( $link[1] ) );
		}
	}

	$here = untrailingslashit( set_url_scheme( home_url( add_query_arg( array() ) ) ) );
	foreach ( $items as $item ) {
		$current = untrailingslashit( set_url_scheme( $item[1] ) ) === $here ? ' aria-current="page"' : '';
		printf( '<li><a href="%s"%s>%s</a></li>' . "\n", esc_url( $item[1] ), $current, esc_html( $item[0] ) );
	}
}
