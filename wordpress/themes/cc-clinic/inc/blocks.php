<?php
/**
 * Turn standard editor blocks back into the design's exact markup on output.
 *
 * Staff edit ordinary blocks (groups, paragraphs, images). The page content
 * marks a few of them with classes, and this filter rewrites them as the site
 * is served:
 *
 *   cc-unwrap       paragraph holding one inline element (a button link):
 *                   output that element without the <p>.
 *   cc-tag-{name}   paragraph or group that stands for another element
 *                   (dt, dd, li, figcaption...): output it as that element.
 *   cc-role-list    add role="list" (lists styled without bullets).
 *   group as <a>    link cards: the link staff edit inside the card
 *                   (class cc-hoist) becomes the card's own link.
 *   images          output the bare <img> with the block's classes, as the
 *                   design's CSS expects, instead of a <figure> wrapper.
 *
 * WordPress's generic wp-block-* classes are dropped from these elements too;
 * the theme's CSS doesn't use them.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Late, so other block filters (which add their own classes) have run first.
add_filter( 'render_block', 'cc_render_block', 1000, 2 );

// Keep straight quotes and dashes exactly as written; the design's copy already uses the right characters.
add_filter( 'run_wptexturize', '__return_false' );

function cc_render_block( $html, $block ) {
	if ( is_admin() || empty( $block['blockName'] ) ) {
		return $html;
	}
	$name = $block['blockName'];
	if ( ! in_array( $name, array( 'core/paragraph', 'core/heading', 'core/group', 'core/list', 'core/list-item', 'core/image', 'core/details' ), true ) ) {
		return $html;
	}

	$html = trim( $html );
	if ( ! preg_match( '#^<([a-z][a-z0-9]*)(\s[^>]*)?>(.*)</\1>$#is', $html, $m ) ) {
		return $html;
	}
	$tag   = strtolower( $m[1] );
	$attrs = isset( $m[2] ) ? $m[2] : '';
	$inner = $m[3];

	$classes = array();
	if ( preg_match( '#\sclass="([^"]*)"#', $attrs, $c ) ) {
		$classes = preg_split( '/\s+/', trim( $c[1] ), -1, PREG_SPLIT_NO_EMPTY );
	}

	// A paragraph holding one inline element: output just that element.
	if ( 'core/paragraph' === $name && in_array( 'cc-unwrap', $classes, true ) ) {
		return $inner;
	}

	// Images: the bare <img>, carrying the block's classes.
	if ( 'core/image' === $name ) {
		if ( false !== strpos( $inner, '<figcaption' ) || ! preg_match( '#^\s*<img\s[^>]*>\s*$#is', $inner ) ) {
			return $html;
		}
		$keep = array_values( array_diff( $classes, array( 'wp-block-image', 'size-full', 'size-large', 'is-resized' ) ) );
		$img  = trim( $inner );
		if ( $keep ) {
			if ( preg_match( '#\sclass="([^"]*)"#', $img ) ) {
				$img = preg_replace( '#\sclass="([^"]*)"#', ' class="' . esc_attr( implode( ' ', $keep ) ) . ' $1"', $img, 1 );
			} else {
				$img = preg_replace( '#^<img#i', '<img class="' . esc_attr( implode( ' ', $keep ) ) . '"', $img );
			}
		}
		return $img;
	}

	$new_tag = $tag;
	$extra   = '';
	$keep    = array();
	foreach ( $classes as $cls ) {
		if ( 0 === strpos( $cls, 'cc-tag-' ) ) {
			$new_tag = substr( $cls, 7 );
			continue;
		}
		if ( 'cc-role-list' === $cls ) {
			$extra .= ' role="list"';
			continue;
		}
		if ( in_array( $cls, array( 'wp-block-group', 'wp-block-heading', 'wp-block-list', 'wp-block-paragraph' ), true ) ) {
			continue;
		}
		$keep[] = $cls;
	}

	// Link cards: move the inner cc-hoist link's href (and target/rel) onto the card.
	if ( 'a' === $tag && 'core/group' === $name && preg_match( '#<a\s([^>]*class="cc-hoist"[^>]*)>(.*?)</a>#is', $inner, $h ) ) {
		$inner = str_replace( $h[0], $h[2], $inner );
		foreach ( array( 'href', 'target', 'rel' ) as $att ) {
			if ( preg_match( '#\b' . $att . '="([^"]*)"#', $h[1], $v ) ) {
				$extra .= ' ' . $att . '="' . $v[1] . '"';
			}
		}
	}

	if ( ! preg_match( '/^[a-z][a-z0-9]*$/', $new_tag ) ) {
		$new_tag = $tag;
	}

	$attrs = preg_replace( '#\sclass="[^"]*"#', '', $attrs );
	$class = $keep ? ' class="' . esc_attr( implode( ' ', $keep ) ) . '"' : '';
	return '<' . $new_tag . $class . $attrs . $extra . '>' . $inner . '</' . $new_tag . '>';
}
