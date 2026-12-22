<?php
/**
 * Clinic details, edited by staff in Appearance → Customize → Clinic details.
 * Every header, footer and contact block reads from here, so a phone number
 * or hours change is made once.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Field definitions: key => [label, default, type]. */
function cc_fields() {
	return array(
		'phone'        => array( 'Phone', '613-291-2956', 'text' ),
		'fax'          => array( 'Fax', '613-907-1352', 'text' ),
		'email'        => array( 'Reception email', 'reception@core-connections.ca', 'email' ),
		'street'       => array( 'Street address', '363 Richmond Rd.', 'text' ),
		'city'         => array( 'City', 'Ottawa', 'text' ),
		'region'       => array( 'Province', 'ON', 'text' ),
		'postal'       => array( 'Postal code', 'K2A 0E7', 'text' ),
		'neighbourhood' => array( 'Neighbourhood', 'Westboro', 'text' ),
		'maps_url'     => array( 'Google Maps link', 'https://maps.google.com/?q=363+Richmond+Rd,+Ottawa,+ON+K2A+0E7', 'url' ),
		'hours'        => array( 'Reception hours', 'Mon–Fri, 8:30am–5pm', 'text' ),
		'booking_url'  => array( 'Online booking link (Jane)', 'https://coreconnectionsphysiotherapy.janeapp.com/locations/core-connections-physiotherapy/book', 'url' ),
		'facebook'     => array( 'Facebook page', 'https://www.facebook.com/Core-Connections-Physiotherapy', 'url' ),
		'instagram'    => array( 'Instagram page', 'https://www.instagram.com/coreconnectionsphysiotherapy/', 'url' ),
		'footer_blurb' => array( 'Footer text (Core Connections)', 'A centre of excellence in pelvic health, pre & postnatal, and orthopedic physiotherapy in Ottawa.', 'textarea' ),
		'ribbon_on'    => array( 'Show the Pessary Clinic ribbon above the header', '1', 'checkbox' ),
		'ribbon_text'  => array( 'Ribbon text', 'Interested in our pessary fitting services?', 'text' ),
		'ribbon_link'  => array( 'Ribbon link text', 'Visit the Ottawa Pessary Clinic', 'text' ),
		'opc_tagline'  => array( 'Pessary Clinic: note under the logo', 'Opening January 2027', 'text' ),
		'opc_blurb'    => array( 'Pessary Clinic: footer text', 'Compassionate, individualized pessary care and pelvic health physiotherapy, in collaboration with Core Connections Physiotherapy. Our new name takes effect January 1, 2027.', 'textarea' ),
		'opc_hours'    => array( 'Pessary Clinic: hours', 'Mon–Fri, 8:30 a.m.–5:00 p.m.', 'text' ),
	);
}

/** Read a clinic detail. */
function cc_opt( $key ) {
	$fields  = cc_fields();
	$default = isset( $fields[ $key ] ) ? $fields[ $key ][1] : '';
	return get_theme_mod( 'cc_' . $key, $default );
}

/** Phone number as a tel: link target, e.g. +16132912956. */
function cc_tel( $key = 'phone' ) {
	$digits = preg_replace( '/\D+/', '', cc_opt( $key ) );
	if ( 10 === strlen( $digits ) ) {
		$digits = '1' . $digits;
	}
	return 'tel:+' . $digits;
}

/** One-line address. */
function cc_address() {
	return sprintf( '%s, %s, %s %s', cc_opt( 'street' ), cc_opt( 'city' ), cc_opt( 'region' ), cc_opt( 'postal' ) );
}

add_action( 'customize_register', function ( WP_Customize_Manager $wp_customize ) {
	$wp_customize->add_section( 'cc_clinic', array(
		'title'       => 'Clinic details',
		'priority'    => 25,
		'description' => 'Contact details, hours and links used in the header, footer and across the site. Change them here once and every page updates.',
	) );

	foreach ( cc_fields() as $key => $field ) {
		list( $label, $default, $type ) = $field;
		$sanitize = 'sanitize_text_field';
		if ( 'url' === $type ) {
			$sanitize = 'esc_url_raw';
		} elseif ( 'email' === $type ) {
			$sanitize = 'sanitize_email';
		} elseif ( 'textarea' === $type ) {
			$sanitize = 'sanitize_textarea_field';
		} elseif ( 'checkbox' === $type ) {
			$sanitize = function ( $v ) {
				return $v ? '1' : '';
			};
		}
		$wp_customize->add_setting( 'cc_' . $key, array(
			'default'           => $default,
			'sanitize_callback' => $sanitize,
		) );
		$wp_customize->add_control( 'cc_' . $key, array(
			'label'   => $label,
			'section' => 'cc_clinic',
			'type'    => $type,
		) );
	}
} );

/*
 * [clinic field="phone"] prints a clinic detail inside page content, so pages
 * can show the phone number or hours without repeating them.
 */
add_shortcode( 'clinic', function ( $atts ) {
	$atts = shortcode_atts( array( 'field' => 'phone', 'link' => '' ), $atts );
	$key  = sanitize_key( $atts['field'] );
	if ( 'address' === $key ) {
		$value = cc_address();
	} else {
		$value = cc_opt( $key );
	}
	if ( 'yes' === $atts['link'] ) {
		if ( 'phone' === $key ) {
			return '<a href="' . esc_attr( cc_tel() ) . '">' . esc_html( $value ) . '</a>';
		}
		if ( 'email' === $key ) {
			return '<a href="mailto:' . esc_attr( $value ) . '">' . esc_html( $value ) . '</a>';
		}
	}
	return esc_html( $value );
} );
