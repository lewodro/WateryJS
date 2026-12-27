// Source: scene.js. Rebuild with npm run shader.
export const scene = `fn mod_float_float( x: f32, y: f32 ) -> f32 {

	return x - y * floor( x / y );

}

fn sat( v: f32 ) -> f32 {

	return clamp( v, 0., 1. );

}

fn line( p: vec2f, a: vec2f, b: vec2f ) -> f32 {

	let d: vec2f = b - a;

	return length( ( p - a ) - ( d * sat( dot( p - a, d ) / dot( d, d ) ) ) );

}

// Smooth union of channel distances over a finite junction length.

fn confluence( a: f32, b: f32, span: f32 ) -> f32 {

	let weight: f32 = sat( .5 + ( ( .5 * ( b - a ) ) / span ) );

	return mix( b, a, weight ) - ( ( span * weight ) * ( 1. - weight ) );

}

fn mole( p: vec2f ) -> f32 {

	return min( line( p, vec2f( -636., -338. ), vec2f( -418., -186. ) ), line( p, vec2f( -418., -186. ), vec2f( -332., -196. ) ) );

}

fn basin( p: vec2f ) -> vec4f {

	return basinAt( clamp( .5 + ( p / 2048. ), vec2f( .001 ), vec2f( .999 ) ) );

}

fn riverHistory( p: vec2f, n: vec4f, f: vec4f ) -> vec4f {

	let upland: f32 = smoothstep( 746., 2179., -p.x );

	return basin( ( ( p + ( 43. * n.xy ) ) + ( 4. * f.xy ) ) + vec2f( 0., upland * ( ( 362. * n.z ) + ( 253. * sin( .003 * p.x ) ) ) ) );

}

fn saltPans( q: vec2f, n: vec4f ) -> vec2f {

	// Linked fault depressions and an interrupted ridge across the playa.

	let fault: vec2f = q + vec2f( ( 128. * n.y ) + ( 36. * n.w ), 86. * n.z );
	let core: f32 = ( line( fault, vec2f( -188., -231. ), vec2f( 24., 38. ) ) - 175. ) + ( 88. * n.x );
	let spur: vec2f = fault + vec2f( ( 52. * sin( fault.y * .014 ) ) + ( 119. * n.w ), 42. * n.x );
	var throat: f32 = ( ( line( spur, vec2f( 6., 0. ), vec2f( 106., 286. ) ) - 33. ) - ( 84. * n.y ) ) + ( 26. * n.x );
	let northPan: f32 = ( length( ( fault - vec2f( 206., 313. ) ) * vec2f( .75, 1.43 ) ) - 99. ) - ( 92. * n.z );
	let ravine: f32 = ( line( spur, vec2f( 152., 242. ), vec2f( 43., 481. ) ) - 17. ) + ( 61. * n.y );
	throat = min( throat, min( northPan, ravine ) );
	let lagoon: f32 = ( line( fault, vec2f( -264., -218. ), vec2f( -378., -119. ) ) - 25. ) + ( 47. * n.z );
	let ridge: f32 = line( fault, vec2f( -97., -32. ), vec2f( -96., 127. ) ) - 42.;
	let islet: f32 = ( line( fault, vec2f( -199., -156. ), vec2f( -141., -37. ) ) - 16. ) - ( 34. * n.w );
	var basin: f32 = max( min( core, min( throat, lagoon ) ), -min( ridge, islet ) );
	let pan: f32 = ( line( fault, vec2f( 439., 96. ), vec2f( 561., 239. ) ) - 107. ) - ( 83. * n.w );
	let rimBar: f32 = ( line( fault, vec2f( 389., 185. ), vec2f( 472., 242. ) ) - 24. ) - ( 23. * n.w );
	let tongue: f32 = ( line( fault, vec2f( 518., 154. ), vec2f( 621., -18. ) ) - 25. ) - ( 31. * n.x );
	let panEdge: f32 = max( confluence( pan, tongue, 72. ), -rimBar );

	// Narrow cross-faults strand resistant ribs and leave a chain of
	// shallow remnant basins beyond the southwest end of the graben.

	let tilted: vec2f = fault + vec2f( 34. * n.z, 53. * n.x );
	let rib: f32 = ( line( tilted, vec2f( -339., -372. ), vec2f( -186., -252. ) ) - 21. ) + ( 47. * n.y );
	let stack: f32 = ( line( tilted, vec2f( -61., -178. ), vec2f( -41., -127. ) ) - 16. ) + ( 29. * n.w );
	let inlet: f32 = ( line( tilted, vec2f( -225., -232. ), vec2f( -495., -301. ) ) - 39. ) + ( 65. * n.w );
	let remnant: f32 = ( line( tilted, vec2f( -546., -261. ), vec2f( -647., -333. ) ) - 24. ) + ( 49. * n.x );
	basin = max( min( confluence( basin, inlet, 42. ), remnant ), -min( rib, stack ) );
	let divide: f32 = ( line( tilted, vec2f( 394., 43. ), vec2f( 533., 168. ) ) - 17. ) + ( 31. * n.z );

	return vec2f( basin, max( panEdge, -divide ) );

}

fn tidalUV( p: vec2f, n: vec4f, f: vec4f, region: vec4f ) -> vec2f {

	var flood: vec2f = ( ( ( p + ( 193. * n.xy ) ) + ( 9. * f.zw ) ) + ( noiseAt( p / 624. ).yx * 57. ) ) + vec2f( 53. * sin( .009 * p.y ), 0. );
	let coastScale: f32 = smoothstep( 740., 2150., abs( p.x ) );
	flood += vec2f( 0., coastScale * ( ( 688. * region.x ) + ( 237. * sin( .002 * p.x ) ) ) );
	let inland: f32 = smoothstep( 701., 1588., flood.y );

	// Vary drainage density and shoreline orientation between basins.
	// Keep the central spill tree at its surveyed scale.

	let flank: f32 = smoothstep( 802., 2110., abs( p.x ) );
	let spacing: f32 = flank * ( ( ( .19 * p.x ) + ( 522. * region.w ) ) + ( 167. * sin( p.x * .004 ) ) );
	flood += vec2f( ( ( inland * region.z ) * 573. ) + spacing, flank * ( ( 271. * region.y ) + ( .23 * flood.y ) ) );
	let bankX: f32 = abs( ( 4096. * fract( ( flood.x + 1024. ) / 4096. ) ) - 2048. ) - 1024.;

	return vec2f( -bankX, flood.y );

}

fn fanPoint( p: vec2f, n: vec4f, f: vec4f ) -> vec2f {

	// The unconfined lower fan widens toward the shelf. Turn each
	// distributary by its cross-fan position as the valley walls recede.

	let release: f32 = smoothstep( 12., 417., -p.y );
	let crossFan: f32 = ( ( p.x + ( .31 * p.y ) ) + ( 112. * n.y ) ) + ( 68. * sin( .006 * p.y ) );
	let turn: f32 = release * ( ( 87. * sin( ( .006 * crossFan ) + ( .004 * p.y ) ) ) + ( 171. * n.w ) );

	return vec2f( ( crossFan + turn ) / ( 1. + ( .54 * release ) ), p.y + ( 72. * n.x ) ) + ( 5. * f.xy );

}

fn bed( p: vec2f, place: f32, n: vec4f, f: vec4f, pixel: f32 ) -> f32 {

	let region: vec4f = noiseAt( ( p / 12417. ) + vec2f( .127 * place, .367 ) );
	let farField: f32 = smoothstep( 530., 2650., length( p ) );
	let q: vec2f = ( ( p + ( 67. * n.xy ) ) + ( 5. * f.xy ) ) + ( ( farField * region.xy ) * 1240. );
	let x: f32 = q.x;
	let y: f32 = q.y;

	if ( place < .5 ) {

		let r: f32 = length( ( q - vec2f( -190., -550. ) ) * vec2f( .73, 1. ) );
		let spit: f32 = ( ( abs( r - 570. ) - clamp( 52. - ( .09 * x ), 7., 122. ) ) + ( max( 0., x - 465. ) * .75 ) ) + ( max( 0., -y - 290. ) * .76 );
		let cape: vec4f = noiseAt( p / 8731. );
		var head: f32 = min( ( y + 175. ) - ( .37 * ( x + 540. ) ), length( q + vec2f( 1760., 1450. ) ) - 1070. );
		head = ( max( head, ( x + 528. ) - ( .22 * ( y + 175. ) ) ) + ( 126. * n.z ) ) + ( 37. * f.z );
		head += smoothstep( 740., 2250., length( q ) ) * ( ( 1150. * cape.w ) + ( 730. * cape.x ) );
		let tongue: f32 = sin( ( ( ( .028 * r ) + ( .008 * x ) ) + ( 2.6 * n.y ) ) + ( .6 * f.z ) );
		let bars: f32 = ( tongue * smoothstep( 8., 94., spit ) ) * ( .92 + ( 1.6 * n.w ) );
		let end: vec2f = q - vec2f( 367., -253. );
		let curl: f32 = length( end * vec2f( .89, 1.07 ) );
		let arc: f32 = ( abs( ( curl - 94. ) + ( 22. * n.z ) ) - 17. ) + ( 9. * f.y );
		let hook: f32 = arc + max( 0., ( -end.x - ( .32 * end.y ) ) - 25. );
		let ledge: f32 = line( q + vec2f( 0., 54. * sin( x * .012 ) ), vec2f( 397., -369. ), vec2f( 120., -539. ) );
		let shelf: vec2f = q + vec2f( 58. * n.z, ( 79. * sin( ( x * .011 ) + .65 ) ) + ( 87. * n.x ) );
		let floodBar: f32 = line( shelf, vec2f( 513., -223. ), vec2f( 843., -125. ) );
		var shoal: f32 = min( ( ledge * .034 ) + .73, ( floodBar * .032 ) + 1.23 ) + ( 2.4 * n.w );
		let gut: f32 = abs( ( ( y + 274. ) + ( .24 * ( x - 265. ) ) ) + ( 48. * n.y ) );
		shoal += 2.6 * exp( -gut * .024 );
		let beach: f32 = min( confluence( ( spit * .036 ) + ( bars * 2.35 ), hook * .064, .74 ), shoal ) + ( .72 * f.y );
		let cut: f32 = abs( ( ( y + 299. ) + ( .24 * ( x - 265. ) ) ) + ( 48. * n.y ) );
		let scour: f32 = ( ( 3.65 * exp( -cut * .029 ) ) * smoothstep( 68., 262., x ) ) * ( 1. - smoothstep( 372., 465., x ) );

		return min( min( beach + scour, head * .113 ), .52 * ( ( mole( p ) - 9. ) + ( 3. * f.z ) ) );

	}

	if ( place < 1.5 ) {

		let localDetail: f32 = 1. - smoothstep( 2., 11., pixel );
		let catchUV: vec2f = tidalUV( p, n, f * localDetail, region );
		let north: f32 = catchUV.y;
		let samplePoint: vec2f = vec2f( catchUV.x, 1024. - abs( north - 1024. ) );
		let creek: f32 = ( ( 255. * basin( samplePoint ).r ) - 64. ) / 32.;
		let level: f32 = ( ( -.46 + ( .98 * n.w ) ) + ( ( .26 * f.x ) * localDetail ) ) - ( .00034 * north );
		let seaEdge: f32 = -.017 * ( ( ( north + 206. ) + ( 155. * n.z ) ) + ( 66. * sin( p.x * .006 ) ) );
		let margin: f32 = smoothstep( 1120., 1840., north + ( 589. * region.x ) );
		var base: f32 = max( level, creek - ( 4. * margin ) );

		if ( ( pixel > 1.3 ) && ( seaEdge < 1. ) ) {

			// Integrate in the warped basin once. Clamp each dry sample at
			// the local meadow so upland relief cannot bury narrow creeks.

			let radius: f32 = min( pixel * .47, 12. );
			let a: vec2f = radius * vec2f( .89, .46 );
			let b: vec2f = radius * vec2f( -.46, .89 );
			let threshold: f32 = ( ( level + ( 4. * margin ) ) * 32. ) + 64.;
			var sum: f32 = max( threshold, 255. * basin( samplePoint + a ).r ) + max( threshold, 255. * basin( samplePoint - a ).r );
			sum += max( threshold, 255. * basin( samplePoint + b ).r ) + max( threshold, 255. * basin( samplePoint - b ).r );
			let mean: f32 = ( ( ( sum * .25 ) - 64. ) / 32. ) - ( 4. * margin );
			base = mix( base, mean, .73 * smoothstep( 1.3, 6., pixel ) );

		}

		// Deposition on the flanks of the three ebb jets. Leave the
		// scoured centre open and taper the platform out to sea.

		let flank: f32 = min( abs( catchUV.x + 826. ), min( abs( catchUV.x + 14. ), abs( catchUV.x - 710. ) ) );
		var shelf: f32 = smoothstep( 29., 74., flank ) * ( 1. - smoothstep( 122., 216., flank + ( 89. * n.x ) ) );
		shelf *= 1. - smoothstep( 52., 141., abs( ( north + 203. ) + ( 43. * n.w ) ) );
		let terrace: f32 = ( -.071 + ( .18 * f.z ) ) + ( .32 * n.x );

		return mix( max( seaEdge, base ), max( creek, terrace ), shelf );

	}

	if ( place < 2.5 ) {

		let fanUV: vec2f = fanPoint( p, n, f );
		let braid: f32 = ( ( 255. * basin( fanUV ).g ) - 64. ) / 32.;
		let flood: f32 = smoothstep( 113., 548., -p.y + ( 139. * n.z ) );
		let edge: f32 = -.012 * ( ( ( ( ( ( p.y + 298. ) + ( 221. * n.z ) ) + ( 99. * n.w ) ) + ( 32. * f.y ) ) + ( 52. * sin( .009 * p.x ) ) ) + ( 81. * exp( -abs( fanUV.x ) * .005 ) ) );
		var terrace: f32 = ( ( -.66 - ( ( .000011 * fanUV.x ) * fanUV.x ) ) + ( .43 * n.w ) ) + ( .13 * f.x );

		// Older braid belts are mostly filled. Compaction leaves damp
		// gravel swales on the flanks and ponds in former deep runs.

		let flank: f32 = smoothstep( 235., 495., abs( fanUV.x ) );

		if ( flank > 0. ) {

			let abandoned: f32 = fanUV.x - ( sign( fanUV.x ) * ( ( 513. + ( .22 * p.y ) ) + ( 147. * n.z ) ) );
			let course: vec2f = vec2f( ( abandoned + ( .28 * p.y ) ) + ( 74. * sin( p.y * .008 ) ), p.y + ( 167. * n.w ) );
			let remnant: f32 = basin( course ).g;
			let fill: f32 = ( ( -1.52 + ( 1.79 * remnant ) ) + ( .48 * n.w ) ) + ( .21 * f.z );
			let limit: f32 = 1. - smoothstep( 825., 1110., abs( p.y ) );
			terrace = mix( terrace, max( terrace, fill ), flank * limit );

		}

		var valley: f32 = max( edge, max( terrace, ( braid + ( .12 * f.y ) ) + ( .39 * flood ) ) );

		// A stranded gravel tongue beside the last approach. Its upstream
		// head is blunt, with a low taper downstream into the current.

		let local: vec2f = p - vec2f( 105., 37. );

		if ( ( abs( local.x ) < 62. ) && ( abs( local.y ) < 83. ) ) {

			// Bar head splits at an oblique chute. Floods leave a much
			// lower toe that curves back into the faster thread.

			let across: f32 = ( ( ( local.x + ( .39 * local.y ) ) + ( 4. * n.z ) ) + ( 3.4 * f.w ) ) + ( 3.9 * sin( local.y * .16 ) );
			let width: f32 = ( 2. + ( 10. * smoothstep( -26., 18., local.y ) ) ) + ( 1.4 * f.z );
			let nose: f32 = max( -local.y - 25., local.y - 30. );
			let shoal: f32 = length( vec2f( across, max( 0., nose ) ) ) - width;
			let chute: f32 = abs( ( ( across - ( .59 * local.y ) ) - 1.6 ) + ( .84 * f.x ) );
			let split: f32 = 1. - smoothstep( .42, 3.54, chute );
			var height: f32 = ( ( .36 + ( .55 * smoothstep( -14., 19., local.y ) ) ) + ( .53 * f.z ) ) + ( .31 * f.x );
			height += .21 * sin( ( ( .59 * across ) + ( .24 * local.y ) ) + ( 1.5 * f.y ) );
			height -= 1.39 * split;
			let edgeFade: f32 = smoothstep( .78, 1., max( abs( local.x ) / 62., abs( local.y ) / 83. ) );
			valley = mix( min( valley, max( -height, ( .185 * shoal ) + ( .18 * f.y ) ) ), valley, edgeFade );

		}

		return valley;

	}

	if ( place < 3.5 ) {

		let history: vec4f = riverHistory( p, n, f );
		var scar: f32 = ( ( history.b * 255. ) - 64. ) / 32.;

		if ( history.w < .001 ) {

			let terrace: vec2f = ( p + ( 175. * n.zw ) ) + ( 21. * f.xy );
			let side: vec4f = riverHistory( terrace, n, f );
			let edgeFade: f32 = smoothstep( 770., 1018., max( abs( terrace.x ), abs( terrace.y ) ) );
			scar = mix( ( ( side.b * 255. ) - 64. ) / 32., -1.6, max( edgeFade, smoothstep( .0, .01, side.w ) ) );

		}

		let plain: f32 = ( -1.24 + ( .85 * n.w ) ) + ( .26 * f.z );
		let inner: f32 = smoothstep( .002, .021, history.w ) * ( 1. - smoothstep( .047, .132, history.w ) );
		let shoal: f32 = inner * ( ( .34 + ( 1.07 * sin( ( ( .025 * p.y ) + ( .014 * p.x ) ) + ( 4. * n.x ) ) ) ) + ( .64 * n.w ) );
		let floodAge: f32 = smoothstep( .22, .39, history.w ) * ( 1. - smoothstep( .85, .99, history.w ) );
		let ponding: f32 = floodAge * smoothstep( -.17, .23, n.w + ( .64 * f.z ) );
		let cutoff: f32 = smoothstep( .86, .99, history.w );
		var infill: f32 = 0.;

		if ( cutoff > 0. ) {

			// Sedges colonise shoaling arms in clumps, leaving narrow
			// fingers of water between the bars behind the plugs.

			let peat: vec4f = noiseAt( ( ( p + ( 13. * f.xy ) ) + ( 34. * n.zw ) ) / vec2f( 172., 86. ) );
			let shoalEdge: f32 = 1. - smoothstep( .23, 1.96, scar );
			infill = ( shoalEdge * smoothstep( -.23, .26, peat.x + ( .71 * f.y ) ) ) * ( .74 + ( .71 * peat.z ) );

		}

		return max( plain, ( ( ( ( scar + ( .87 * n.z ) ) + ( .28 * f.w ) ) - shoal ) + ( .46 * ponding ) ) + ( cutoff * ( ( ( .41 * f.y ) + ( .16 * f.x ) ) - infill ) ) );

	}

	let pans: vec2f = saltPans( q, n );
	let fault: vec2f = q + vec2f( ( 128. * n.y ) + ( 36. * n.w ), 86. * n.z );
	var pool: f32 = min( pans.x, pans.y );
	pool = min( pool, 530. - ( farField * ( ( ( 1450. * region.z ) + ( 420. * n.w ) ) + ( 660. * region.x ) ) ) );
	let playa: f32 = ( ( -.035 * pool ) + ( 2.6 * n.z ) ) + ( .42 * f.z );
	let runnel: vec4f = noiseAt( ( ( fault + ( 41. * n.xy ) ) + ( f.zw * 5. ) ) / vec2f( 93., 411. ) );
	var incision: f32 = 1. - smoothstep( .0, .064, abs( ( runnel.y + ( .24 * runnel.z ) ) + ( .093 * f.x ) ) );
	incision *= smoothstep( -.26, .17, runnel.w + ( .38 * f.w ) );

	// Former lake levels leave shelves. Dissolution cuts the lips
	// where several shallow runoff paths converge.

	let shore: f32 = 1. - smoothstep( .17, 2.2, abs( playa ) );
	let rinse: vec4f = noiseAt( ( fault + ( 13. * f.zw ) ) / vec2f( 151., 369. ) );
	let basinLevel: f32 = playa + ( .16 * rinse.x );
	let stepHeight: f32 = .068 * sin( ( 11. * basinLevel ) + ( 2. * rinse.z ) );
	let gullies: f32 = smoothstep( .04, .33, rinse.w + ( .44 * f.z ) );

	// A hard cap preserves two uneven scarps above the runoff fan.
	// Leave the active waterline intact where the fan cuts the cap.

	let exposure: f32 = smoothstep( -.23, .26, ( n.y - ( .63 * rinse.z ) ) + .17 );
	let lower: f32 = smoothstep( .86, 1.52, -playa + ( .63 * n.x ) );
	let upper: f32 = smoothstep( 3.2, 4.1, -playa + ( 1.36 * n.w ) );
	let scarp: f32 = ( ( ( .81 * lower ) + ( 1.67 * upper ) ) * exposure ) * ( 1. - ( .7 * gullies ) );

	return ( playa - scarp ) + ( shore * ( ( ( stepHeight + ( .47 * incision ) ) + ( .26 * gullies ) ) - .11 ) );

}

// Approximate the boundary of each drying polygon by the distance gap
// between its nearest and second nearest nucleation sites.

fn saltCracks( p: vec2f, width: f32 ) -> f32 {

	let cell: vec2f = floor( p );
	let local: vec2f = fract( p );
	var nearD: f32 = 8.;
	var nextD: f32 = 8.;

	for ( var j: i32 = -1; j <= 1; j = j + 1 ) {

		for ( var i: i32 = -1; i <= 1; i = i + 1 ) {

			let neighbour: vec2f = vec2f( f32( i ), f32( j ) );
			let seed: vec2f = noiseAt( ( cell + neighbour ) * .197 ).xy;
			let v: vec2f = ( ( neighbour + vec2f( .5 ) ) + clamp( 1.63 * seed, vec2f( -.45 ), vec2f( .45 ) ) ) - local;
			let d: f32 = dot( v, v );
			nextD = min( nextD, max( d, nearD ) );
			nearD = min( nearD, d );

		}

	}

	return 1. - smoothstep( .0, width, sqrt( nextD ) - sqrt( nearD ) );

}

// A translating planing hull, divergent wave trains and fading prop wash.
// Stationary deep-water wave trains on either side of the Kelvin cusp.
// Return aerated coverage and a signed light perturbation separately.

fn wake( q: vec2f, speed: f32, detail: f32, pixel: f32 ) -> vec2f {

	if ( ( ( q.x > 7. ) || ( q.x < -223. ) ) || ( abs( q.y ) > 95. ) ) {

		return vec2f( 0. );

	}

	let age: f32 = max( 0., -q.x );
	let beam: f32 = abs( q.y );
	let bow: f32 = ( exp( -abs( ( beam - 1.61 ) + ( .28 * q.x ) ) * 1.6 ) * smoothstep( -6., -1., q.x ) ) * ( 1. - smoothstep( 3., 6., q.x ) );
	let tail: f32 = smoothstep( 0., 6., age ) * ( 1. - smoothstep( 142., 223., age ) );
	let reach: f32 = max( 1., age );
	let spread: f32 = 1.6 + ( .032 * age );
	let foamAge: f32 = age / speed;
	let filtered: f32 = sqrt( ( spread * spread ) + ( ( .47 * pixel ) * pixel ) );
	let wash: f32 = ( ( exp( ( ( -beam * beam ) / ( filtered * filtered ) ) - ( .073 * foamAge ) ) * sat( .83 + ( 1.6 * detail ) ) ) * spread ) / filtered;
	let r: f32 = max( .018, beam / reach );
	let cusp: f32 = 1. - smoothstep( .336, .372 + ( pixel / reach ), r );
	let root: f32 = sqrt( max( 0., 1. - ( ( 8. * r ) * r ) ) );
	let tangent: vec2f = vec2f( ( 2. * r ) / ( 1. + root ), ( 1. + root ) / ( 4. * r ) );
	let scale: vec2f = sqrt( 1. + ( tangent * tangent ) );
	let phase: vec2f = ( ( ( 9.81 / ( speed * speed ) ) * scale ) * ( age - ( beam * tangent ) ) ) + vec2f( .785, -.785 );
	let band: vec2f = 1. - smoothstep( vec2f( 1.2 ), vec2f( 3.1 ), ( ( ( pixel * 9.81 ) / ( speed * speed ) ) * scale ) * scale );
	let crests: vec2f = cos( phase + ( .54 * detail ) ) * band;
	let crest: f32 = max( crests.x * .83, crests.y );
	let energy: f32 = ( ( cusp * tail ) * exp( -.024 * foamAge ) ) * ( .47 + ( .53 * smoothstep( .09, .32, r ) ) );

	// Integrate unresolved crest coverage across the wedge instead
	// of losing both branches as soon as the wavelengths fall below a pixel.

	let unresolved: f32 = 1. - ( .5 * ( band.x + band.y ) );
	let foamMean: f32 = ( .087 + ( .137 * smoothstep( .17, .34, r ) ) ) * unresolved;
	let froth: f32 = ( smoothstep( .51, .97, crest + ( .42 * detail ) ) + foamMean ) * energy;

	return vec2f( ( bow + ( tail * wash ) ) + ( .49 * froth ), ( .098 * energy ) * ( crests.x + crests.y ) );

}

// Warp a periodic crown field with the same displacement on both passes.

fn stand( p: vec2f, terrain: vec4f ) -> vec4f {

	return crownAt( ( p + ( 43. * terrain.zw ) ) / 283. );

}

fn woodland( p: vec2f, site: f32, rise: f32, n: vec4f, shrub: vec4f ) -> f32 {

	let wooded: f32 = 1. - smoothstep( 3., 4., site );
	let dry: f32 = smoothstep( .55, 1.52, rise );
	let opening: f32 = smoothstep( -.21, .19, ( shrub.y + n.w ) + ( .32 * n.z ) );

	if ( ( site > 2.5 ) && ( site < 3.5 ) ) {

		// Alder stands occupy drained ridges above the wet swales.

		let levee: f32 = smoothstep( .19, .62, rise ) * ( 1. - smoothstep( 1.02, 1.43, rise ) );
		let lots: vec4f = noiseAt( ( ( p + ( 81. * n.xy ) ) + ( 12. * shrub.xy ) ) / 897. );
		let clearing: f32 = smoothstep( -.17, .09, ( lots.y + ( .35 * n.z ) ) + ( .38 * shrub.z ) );
		let groves: f32 = smoothstep( -.16, .11, ( n.z + ( .41 * shrub.z ) ) + ( .53 * lots.w ) );

		// Root establishment requires a stable surface. Keep fresh
		// gravel exposed and avoid the frequently flooded swales.

		let history: f32 = riverHistory( p, n, shrub ).w;
		let floodplain: f32 = smoothstep( .24, .32, history ) * ( 1. - smoothstep( .72, .86, history ) );
		let colonisation: f32 = ( history + ( .048 * lots.z ) ) + ( .018 * shrub.z );
		let pioneer: f32 = smoothstep( .005, .021, history ) * ( 1. - smoothstep( .048, .123, colonisation ) );
		let stable: f32 = 1. - ( ( floodplain * ( 1. - smoothstep( .39, 1.34, rise ) ) ) * .91 );

		return ( ( stable * ( 1. - pioneer ) ) * clearing ) * max( dry, levee * ( .39 + ( .61 * groves ) ) );

	}

	return ( ( dry * opening ) * wooded ) * ( 1. - smoothstep( .0, .8, 1. - abs( site - 1. ) ) );

}

// Tussocks break up the contact line at metre scale. The same patches
// affect the skyline, the rush canopy and the water in their lee.

fn tussocks( p: vec2f, f: vec4f ) -> f32 {

	let tuft: vec4f = crownAt( ( p + ( 2.7 * f.xy ) ) / vec2f( 32., 43. ) );

	return smoothstep( .08, .72, tuft.x ) * smoothstep( -.28, .25, f.z + ( .24 * tuft.w ) );

}

// Alluvial cobbles in metres, elongated along the local channel.
// Keep cast shadows and lit faces inside the same jittered cell.

fn gravelFace( base: vec3f, point: vec2f, level: f32, pixel: f32 ) -> vec3f {

	let bed: vec2f = vec2f( ( .92 * point.x ) + ( .39 * point.y ), ( .92 * point.y ) - ( .39 * point.x ) );
	let fines: vec4f = noiseAt( bed / 4.7 );
	let gravelRuns: vec4f = noiseAt( bed / 22. );
	var cell: vec2f = ( ( bed + ( .72 * gravelRuns.xy ) ) + ( .17 * fines.zw ) ) / vec2f( .43, .58 );
	cell += vec2f( .49 * floor( cell.y ), 0. );
	let seed: vec4f = noiseAt( floor( cell ) * .217 );
	let delta: vec2f = ( fract( cell ) - .5 ) - ( .32 * seed.xy );
	let radius: f32 = .186 + ( .26 * seed.w );
	let blur: f32 = clamp( pixel * 1.7, .038, .29 );
	let mask: f32 = 1. - smoothstep( radius - blur, radius + blur, length( delta ) );
	let shadow: f32 = 1. - smoothstep( radius - blur, radius + blur, length( delta + vec2f( .084, .051 ) ) );
	let wet: f32 = 1. - smoothstep( .06, .46, level + ( .12 * fines.z ) );
	let light: f32 = clamp( dot( delta, vec2f( .77, .64 ) ) / radius, -1., 1. );
	let stone: vec3f = mix( vec3f( .308, .283, .239 ), vec3f( .764, .691, .518 ), .5 + seed.z );
	let gravel: vec3f = mix( base * ( 1. - ( .52 * shadow ) ), stone * ( .93 + ( .61 * light ) ), mask );
	let broken: f32 = smoothstep( -.28, .27, ( gravelRuns.z + ( .84 * fines.x ) ) + ( .52 * seed.y ) );

	return mix( base, ( gravel * ( 1. - ( .29 * wet ) ) ) + ( .16 * fines.y ), broken * ( 1. - smoothstep( .069, .43, pixel ) ) );

}

// Estimate the long axis of a pixel on the bank from the relative
// slope of the ray and the sampled surface. Integrate along that axis.

fn filteredGravel( base: vec3f, point: vec2f, level: f32, pixel: f32, forward: vec2f, incidence: f32 ) -> vec3f {

	let span: f32 = pixel / max( .064, abs( incidence ) );
	let width: f32 = max( pixel, .33 * span );

	if ( width >= .43 ) {

		return base;

	}

	let center: vec3f = gravelFace( base, point, level, width );

	if ( span <= .067 ) {

		return center;

	}

	let stepUV: vec2f = forward * ( .319 * span );
	let nearStone: vec3f = gravelFace( base, point - stepUV, level, width );
	let farStone: vec3f = gravelFace( base, point + stepUV, level, width );

	return mix( center, .5 * ( nearStone + farStone ), .63 * smoothstep( .067, .16, span ) );

}

// Angular height and radiance of one depth layer. Reuse its horizon
// below the waterline for the reflected ray.

fn skyline( origin: vec2f, bearing: vec2f, reach: f32, place: f32 ) -> vec4f {

	let shore: vec2f = origin + ( bearing * reach );
	let coarse: vec4f = noiseAt( ( shore / 2540. ) + ( noiseAt( shore / 9256. ).xy * .39 ) );
	let scrub: vec4f = noiseAt( shore / 174. );
	let ground: f32 = -bed( shore, place, coarse, scrub, 0. );
	let exposed: f32 = smoothstep( .02, .85, ground );
	let salt: f32 = smoothstep( 3., 4., place );
	let forest: f32 = smoothstep( .45, 1.52, ground ) * ( 1. - salt );
	let top: vec4f = noiseAt( shore / 29. );
	let marsh: f32 = 1. - smoothstep( .15, .83, abs( place - 1. ) );
	let tree: vec4f = stand( shore, coarse );
	let grove: f32 = woodland( shore, place, ground, coarse, scrub );
	var gap: f32 = smoothstep( .04, .31, tree.x );
	var crowns: f32 = ( ( ( gap * ( 1. - marsh ) ) * grove ) * smoothstep( .7, 1.82, ground ) ) * ( ( 1.3 + ( 8.8 * tree.x ) ) + ( 1.6 * top.w ) );

	if ( place < .5 ) {

		// Project the shoulders of neighbouring crowns into this bearing.
		// The sample spacing grows with distance, so retain small openings
		// near the beach and integrate more foliage on the far bank.

		let side: vec2f = vec2f( -bearing.y, bearing.x ) * mix( 1.37, 3.8, smoothstep( 32., 281., reach ) );
		let west: vec4f = stand( shore - side, coarse );
		let east: vec4f = stand( shore + side, coarse );
		let shoulders: f32 = max( west.x, east.x );
		let lobes: f32 = noiseAt( shore / 12. ).w;
		let canopy: f32 = max( tree.x, ( .84 * shoulders ) - .07 );
		let occupied: f32 = smoothstep( .04, .26, canopy );
		crowns = ( ( occupied * grove ) * smoothstep( .58, 1.44, ground ) ) * ( ( 1.32 + ( 6.78 * sqrt( max( 0., canopy ) ) ) ) + ( .96 * lobes ) );
		gap = occupied;

	}

	let trees: f32 = ( forest * ( ( .84 + ( .7 * top.y ) ) + crowns ) ) * ( 1. - ( .56 * marsh ) );
	let rushes: f32 = marsh * tussocks( shore, scrub );
	let bluff: f32 = min( ground * ( 1. - ( .43 * salt ) ), 6. + ( coarse.y * 6. ) ) * ( 1. - ( .61 * marsh ) );

	// Distant terraces rise behind the immediate shore. Vary their
	// elevation by catchment so the tidal horizon stays low.

	let ridge: vec4f = noiseAt( ( shore / 5380. ) + vec2f( .31 * place, .18 ) );
	let upland: f32 = smoothstep( 251., 855., reach ) * ( .34 + ( .66 * ( 1. - marsh ) ) );
	let distant: f32 = ( ( 9. + ( 32. * ridge.z ) ) + ( 14. * coarse.w ) ) + ( 6. * scrub.y );
	var height: f32 = ( exposed * ( 1. - ( .31 * salt ) ) ) * ( ( ( ( max( 0., bluff ) + trees ) + .46 ) + ( .63 * top.y ) ) + ( upland * max( 0., distant ) ) );
	let marshEdge: f32 = marsh * smoothstep( -.14, .11, ground );
	let bladeTips: f32 = smoothstep( -.17, .23, top.z + ( .46 * top.w ) );
	height += ( rushes * ( .43 + ( .64 * bladeTips ) ) ) * marshEdge;
	let gravel: f32 = 1. - smoothstep( .0, .5, abs( place - 2. ) );
	let lowBar: f32 = gravel * ( 1. - smoothstep( .85, 1.67, ground ) );
	height = mix( height, max( 0., ground + ( .067 * top.y ) ), lowBar );
	var bank: vec3f = mix( vec3f( .382, .354, .268 ), vec3f( .118, .204, .149 ), forest );

	if ( place > 3.5 ) {

		// Crust follows the cap surface down to the wet ledge. Avoid
		// lifting a second horizontal shelf above the actual terrace.

		let slab: f32 = smoothstep( .04, .44, ground + ( .23 * top.w ) );
		let plate: vec3f = mix( vec3f( .348, .312, .24 ), vec3f( .838, .819, .738 ), slab );
		bank = mix( plate, vec3f( .664, .562, .422 ), smoothstep( 2., 6., ground ) );
		height = mix( max( 0., ground + ( .067 * top.y ) ), height, smoothstep( 78., 245., reach ) );

	}

	let rush: vec3f = mix( vec3f( .156, .24, .122 ), vec3f( .462, .408, .233 ), sat( ( ( .38 + coarse.z ) + scrub.x ) + ( .32 * top.w ) ) );
	bank = mix( bank, rush, marshEdge * max( forest, rushes ) );
	bank *= 1. - ( ( ( .24 * rushes ) * marshEdge ) * ( 1. - bladeTips ) );
	let lightAxis: vec2f = normalize( vec2f( .58 + ( .18 * cos( place * 2.1 ) ), .43 * cos( place * 2.8 ) ) );
	let leafLight: f32 = dot( ( tree.yz * 2. ) - vec2f( 1. ), lightAxis );
	let cover: f32 = grove * gap;
	let shade: f32 = stand( shore + ( lightAxis * 5. ), coarse ).x - tree.x;
	bank = mix( bank, vec3f( .183, .276, .114 ) * ( ( .64 + ( .81 * tree.w ) ) + ( .48 * leafLight ) ), cover );
	bank *= 1. - ( ( .36 * grove ) * smoothstep( .09, .6, shade ) );
	bank = mix( bank, vec3f( .334, .324, .291 ) + ( .24 * ridge.z ), upland * .36 );
	bank *= ( 1. + ( .54 * top.x ) ) + ( .31 * coarse.w );
	bank *= ( .94 + ( .37 * scrub.x ) ) + ( .37 * top.w );

	if ( place < .5 ) {

		let wall: f32 = 1. - smoothstep( 7., 10., mole( shore ) );
		let deck: f32 = 1. - smoothstep( 3.4, 5.7, mole( shore ) );
		height = mix( height, mix( 1.81 + ( .94 * top.w ), 2.82, deck ), wall );
		bank = mix( bank, vec3f( .376, .355, .318 ) + ( .22 * top.w ), wall );

	}

	bank = mix( bank, mix( vec3f( .36, .329, .261 ), vec3f( .69, .591, .405 ), exposed ) + ( .14 * top.z ), lowBar );

	return vec4f( mix( bank, vec3f( .71, .79, .832 ), 1. - exp( -reach * ( .00109 - ( .00042 * marsh ) ) ) ), height );

}

// Dense near the camera, with increasing sample spacing out to 1.2 km.

fn bankRange( row: f32 ) -> f32 {

	return 5. + ( row * ( .88 + ( ( .0105 * row ) * row ) ) );

}

fn bankSample( uv: vec2f, origin: vec2f, place: f32, heading: f32 ) -> vec4f {

	let angle: f32 = heading + ( ( uv.x - .5 ) * 3.14159265 );
	let bank: vec4f = skyline( origin, vec2f( sin( angle ), cos( angle ) ), bankRange( uv.y * 48. ), place );

	// Allocate more of the height byte to metre-scale banks.


	return vec4f( bank.xyz, sqrt( sat( bank.w / 36. ) ) );

}

// Wind carries a single cloud sheet. Project it along the viewing
// direction for the sky and along the solar direction for the penumbra.

fn cloudCover( point: vec2f, seconds: f32, place: f32 ) -> f32 {

	let offset: vec2f = vec2f( 3191., 5479. ) * place;
	let parcel: vec2f = ( point + offset ) - ( vec2f( 4.7, 1.8 ) * seconds );
	let mass: vec4f = noiseAt( parcel / 10700. );
	let billow: vec4f = noiseAt( ( parcel + ( 481. * mass.xy ) ) / 3220. );
	let scud: vec4f = noiseAt( ( ( parcel + ( 82. * billow.yz ) ) - ( vec2f( .73, .42 ) * seconds ) ) / 1421. );
	let moisture: f32 = ( ( mass.z + ( .67 * billow.x ) ) + ( .18 * billow.w ) ) + ( .21 * scud.x );
	let arid: f32 = smoothstep( 3., 4., place );

	return smoothstep( .015, .315, moisture - ( .19 * arid ) );

}

// Integrate a few hundred metres of vertical cloud development.
// At shallow angles the visible base hides the upper, sunlit layer.

fn cloudSky( sky: vec3f, origin: vec3f, ray: vec3f, sun: vec3f, t: f32, place: f32 ) -> vec3f {

	var colour: vec3f = sky;

	if ( ray.z > .019 ) {

		let slope: f32 = max( .062, ray.z );
		let path: vec2f = ray.xy / slope;
		let base: vec2f = origin.xy + ( path * max( 0., 1080. - origin.z ) );
		let humidity: f32 = .97 - ( .43 * smoothstep( 3., 4., place ) );
		let altitude: f32 = smoothstep( .019, .22, ray.z ) * humidity;
		let low: f32 = cloudCover( base, t, place );
		let mid: f32 = cloudCover( ( base + ( path * 96. ) ) - ( sun.xy * 42. ), t, place );
		let top: f32 = cloudCover( ( base + ( path * 238. ) ) - ( sun.xy * 81. ), t, place );
		let shade: f32 = cloudCover( base + ( sun.xy * 221. ), t, place );
		let density: f32 = ( ( .54 * low ) + ( .31 * mid ) ) + ( .15 * top );
		let light: f32 = sat( ( ( .71 - ( .54 * shade ) ) + ( .43 * ( top - low ) ) ) + ( .22 * dot( ray, sun ) ) );
		let vapour: vec3f = mix( vec3f( .472, .55, .633 ), vec3f( 1., .974, .891 ), light );
		colour = mix( colour, vapour, altitude * smoothstep( .06, .74, density ) );

	}

	return colour;

}

fn farBanks( background: vec3f, origin: vec3f, ray: vec3f, place: f32, offset: f32, blur: f32 ) -> vec3f {

	// Terrace silhouettes beyond the polar strip. Sample each range
	// in world space so the ridges retain parallax through the approach.

	var colour: vec3f = background;

	if ( ( ( ray.z >= 0. ) && ( ray.z < .15 ) ) && ( origin.z < 190. ) ) {

		let bearing: vec2f = normalize( ray.xy );
		let salt: f32 = smoothstep( 3., 4., place );
		let relief: f32 = .27 + ( .73 * salt );

		for ( var k: i32 = 0; k < 3; k = k + 1 ) {

			let layer: f32 = f32( k );
			let range: f32 = 4700. - ( 1470. * layer );
			let travel: f32 = max( 1., range - offset );
			let ridgeUV: vec2f = origin.xy + ( bearing * travel );
			let massif: vec4f = noiseAt( ( ridgeUV / 5847. ) + vec2f( .17 * place, .23 * layer ) );
			let scree: vec4f = noiseAt( ( ridgeUV + ( 82. * massif.zw ) ) / 1024. );
			let height: f32 = ( range * relief ) * ( ( ( ( .047 - ( .011 * layer ) ) + ( .059 * massif.x ) ) + ( .023 * massif.z ) ) + ( .012 * scree.w ) );
			let angle: f32 = ( height - origin.z ) / travel;
			let aa: f32 = blur;
			let cover: f32 = 1. - smoothstep( angle - aa, angle + aa, ray.z );
			var strata: vec3f = mix( vec3f( .182, .231, .202 ), vec3f( .513, .382, .279 ), salt );
			strata *= ( .89 + ( .48 * massif.w ) ) + ( .17 * scree.x );
			let clarity: f32 = ( ( .21 + ( .115 * layer ) ) * ( 1. - smoothstep( 42., 190., origin.z ) ) ) * ( 1. - smoothstep( .72 * range, range, offset ) );
			colour = mix( colour, strata, cover * clarity );

		}

	}

	return colour;

}

// Shared navigation mark material for the eye and water bounce.

fn beaconPaint( level: f32, across: f32, aa: f32 ) -> vec3f {

	let red: f32 = smoothstep( 6.41 - aa, 6.41 + aa, level );
	var paint: vec3f = mix( vec3f( .903, .861, .756 ), vec3f( .746, .137, .071 ), red );
	let ledge: f32 = 1. - smoothstep( .067, .067 + aa, abs( level - 8.28 ) );
	let joint: f32 = 1. - smoothstep( .018, .018 + aa, abs( level - 4.83 ) );
	let wear: vec4f = noiseAt( vec2f( across, level ) / vec2f( 4., 12. ) );
	paint *= ( ( ( .86 - ( .31 * across ) ) + ( .13 * wear.z ) ) - ( .26 * joint ) ) - ( .51 * ledge );
	paint *= .61 + ( .39 * smoothstep( 2.61, 3.54, level + ( .36 * wear.w ) ) );
	let lens: f32 = 1. - smoothstep( .21, .21 + aa, length( vec2f( across, level - 8.93 ) ) );

	return mix( paint, vec3f( 1., .742, .433 ), lens );

}

fn shade( uv: vec2f, cam: vec4f, env: vec4f, heading: f32 ) -> vec3f {

	let t: f32 = env.x;
	let place: f32 = env.y;
	let pitch: f32 = cam.w;
	let localRay: vec3f = normalize( vec3f( uv.x, cos( pitch ) + ( uv.y * sin( pitch ) ), -sin( pitch ) + ( uv.y * cos( pitch ) ) ) );
	let forward: vec2f = vec2f( sin( heading ), cos( heading ) );
	let ray: vec3f = vec3f( ( localRay.y * forward ) + ( localRay.x * vec2f( forward.y, -forward.x ) ), localRay.z );
	let sun: vec3f = normalize( vec3f( .58 + ( .18 * cos( place * 2.1 ) ), .43 * cos( place * 2.8 ), .91 ) );
	let haze: f32 = mix( .18, .48, smoothstep( 3., 4., place ) );
	let horizon: vec3f = mix( vec3f( .684, .784, .833 ), vec3f( .967, .819, .652 ), haze );
	var sky: vec3f = mix( horizon, vec3f( .191, .418, .647 ), smoothstep( .0, .63, ray.z ) );
	var occlusionWeight: f32 = 0.;
	var bankColor: vec3f = vec3f( 0. );
	var groundHit: vec2f = vec2f( 0. );

	// Intersect consecutive height samples, rather than drawing a series
	// of vertical curtains. Stop at the first positive-height crossing.

	if ( ( ( ray.z > -.54 ) && ( ray.z < .39 ) ) && ( cam.z < 80. ) ) {

		let bearing: vec2f = normalize( ray.xy );
		let angle: f32 = ray.z / length( ray.xy );
		let column: f32 = .5 + ( asin( clamp( localRay.x / length( localRay.xy ), -1., 1. ) ) / 3.14159265 );
		var before: f32 = cam.z;
		var last: f32 = 0.;
		var previous: vec4f = vec4f( 0. );

		for ( var j: i32 = 0; j < 48; j = j + 1 ) {

			let row: f32 = f32( j ) + .5;
			let reach: f32 = bankRange( row );
			let bank: vec4f = readBank( vec2f( column, row / 48. ) );
			let relief: f32 = ( bank.w * bank.w ) * 36.;
			let elevation: f32 = cam.z + ( angle * reach );
			let clearance: f32 = elevation - relief;
			let pixelWidth: f32 = .025 + ( ( reach * .67 ) / env.w );

			if ( ( clearance <= pixelWidth ) && ( relief > .025 ) ) {

				let u: f32 = sat( before / max( .0001, before - clearance ) );
				let distanceHit: f32 = mix( last, reach, u );
				let height: f32 = mix( ( previous.w * previous.w ) * 36., relief, u );
				let point: vec2f = cam.xy + ( bearing * distanceHit );
				let fleck: vec4f = noiseAt( ( point + ( vec2f( .17, 1. ) * height ) ) / vec2f( 8., 14. ) );
				let tone: vec3f = mix( previous.xyz, bank.xyz, mix( 1., u, step( .01, last ) ) );
				let light: f32 = smoothstep( .35, 2.4, height + ( .52 * fleck.y ) );
				let fade: f32 = 1. - smoothstep( .11, .77, distanceHit / env.w );
				var face: vec3f = tone * ( ( .77 + ( .34 * light ) ) + ( fade * ( ( .32 * fleck.w ) + ( .23 * fleck.z ) ) ) );
				face = mix( face, vec3f( .37, .308, .21 ) * ( .91 + fleck.x ), 1. - smoothstep( .14, .55, height + ( .31 * fleck.z ) ) );

				// Break the shaded understory into gaps below taller crowns.

				if ( ( place < .5 ) && ( distanceHit < 430. ) ) {

					let trunk: vec4f = stand( point, noiseAt( ( point / 2540. ) + ( noiseAt( point / 9256. ).xy * .39 ) ) );
					let bole: f32 = smoothstep( .72, .93, trunk.x + ( .23 * fleck.w ) );
					let baseShade: f32 = smoothstep( 2.4, 6., relief ) * ( 1. - smoothstep( .19, .62, height / max( .1, relief ) ) );
					let gaps: f32 = smoothstep( -.2, .12, fleck.z + ( .31 * trunk.w ) );
					let shaded: vec3f = mix( vec3f( .076, .109, .064 ), vec3f( .273, .241, .163 ), gaps );
					face = mix( face, mix( shaded, vec3f( .107, .081, .047 ), bole ), .83 * baseShade );

				}

				if ( ( place < .5 ) && ( distanceHit < 330. ) ) {

					let armour: f32 = 1. - smoothstep( 8., 13., mole( point ) );
					let cap: f32 = smoothstep( 1.91, 2.34, height );
					var rubble: vec3f = vec3f( .276, .266, .248 ) * ( ( .92 + ( .84 * fleck.z ) ) + ( .62 * fleck.x ) );
					rubble *= .61 + ( .39 * smoothstep( .15, .83, height + ( .37 * fleck.y ) ) );
					face = mix( face, mix( rubble, vec3f( .698, .663, .581 ) + ( .084 * fleck.w ), cap ), armour );

				}

				if ( ( ( place > 2.5 ) && ( place < 3.5 ) ) && ( distanceHit < 230. ) ) {

					// A steep scarp exposes layered silt under a thin root mat.
					// Anchor vertical detail at the bank rather than projecting
					// it onto a receding water plane.

					let toe: vec2f = cam.xy + ( bearing * reach );
					let wall: f32 = dot( toe, vec2f( .94, .342 ) );
					let fissure: vec4f = noiseAt( vec2f( wall + ( .18 * height ), height ) / vec2f( 12., 37. ) );
					let root: f32 = 1. - smoothstep( .012, .065, abs( fissure.x + ( .31 * fleck.z ) ) );
					let level: f32 = ( height + ( .12 * fissure.w ) ) + ( .19 * fleck.z );
					let seam: f32 = smoothstep( .04, .16, abs( level - .48 ) );
					var bankSoil: vec3f = mix( vec3f( .129, .092, .057 ), vec3f( .474, .321, .191 ), smoothstep( .08, .84, level ) );
					bankSoil *= ( ( .75 + ( .28 * seam ) ) + ( .39 * fissure.y ) ) + ( .28 * fleck.x );
					bankSoil = mix( bankSoil, vec3f( .164, .109, .068 ), root * smoothstep( .27, .85, level ) );
					let leaves: f32 = smoothstep( .95, 1.43, level + ( .36 * fissure.y ) );
					var foliage: vec3f = mix( vec3f( .062, .121, .056 ), vec3f( .239, .335, .106 ), sat( ( .41 + fleck.w ) + fissure.y ) );
					foliage *= .59 + ( .47 * smoothstep( 1.37, 3.8, level ) );
					face = mix( face, mix( bankSoil, foliage, leaves ), 1. - smoothstep( 68., 230., distanceHit ) );

				}

				let reliefLight: f32 = ( ( ( previous.w * previous.w ) * 36. ) - relief ) / max( 1., reach - last );
				var surfaceColor: vec3f = mix( face, tone, smoothstep( 80., 415., distanceHit ) ) * ( 1. + ( .21 * clamp( reliefLight, -1., 1. ) ) );
				let visible: f32 = smoothstep( -.54, -.22, ray.z ) * ( 1. - smoothstep( .24, .39, ray.z ) );

				// The coverage ramp must not repeatedly accumulate the
				// translucent tip of a gravel bar along the same sight line.

				let lowBar: f32 = ( 1. - smoothstep( .0, .5, abs( place - 2. ) ) ) * ( 1. - smoothstep( 68., 114., distanceHit ) );
				var opacity: f32 = mix( smoothstep( .04, .38, height ), smoothstep( .003, .084, height ), lowBar );
				surfaceColor = mix( surfaceColor, tone * ( .93 + ( .26 * fleck.y ) ), lowBar * .76 );

				if ( lowBar > .0 ) {

					surfaceColor = filteredGravel( surfaceColor, point, height, distanceHit / env.w, bearing, angle + reliefLight );

				}

				if ( ( place > 3.5 ) && ( distanceHit < 235. ) ) {

					let level: f32 = ( height + ( .12 * fleck.w ) ) + ( .07 * fleck.y );
					let wet: f32 = 1. - smoothstep( .03, .24, level );
					let seam: f32 = 1. - smoothstep( .012, .065, abs( level - .33 ) );
					let gypsum: vec3f = mix( tone, vec3f( .898, .875, .782 ) + ( .14 * fleck.z ), .54 );
					surfaceColor = mix( gypsum, vec3f( .363, .312, .226 ), wet ) * ( 1. - ( .24 * seam ) );
					opacity = smoothstep( .005, .125, height );

				}

				if ( ( ( place > .5 ) && ( place < 1.5 ) ) && ( distanceHit < 180. ) ) {

					// Project stems at a fixed range within each profile layer.
					// Open the gaps above the dense basal leaves to reveal water.

					let station: f32 = dot( bearing, vec2f( .72, .694 ) ) * reach;
					let lean: f32 = height * ( .13 + ( .14 * fleck.z ) );
					let stalk: vec4f = noiseAt( vec2f( station - lean, height ) / vec2f( 2.6, 41. ) );
					let tips: f32 = smoothstep( .22, .91, height + ( .21 * fleck.x ) );
					let bundle: f32 = smoothstep( -.24, .16, ( ( stalk.x + ( .66 * stalk.w ) ) + ( .29 * fleck.y ) ) - ( .19 * tips ) );
					let resolved: f32 = 1. - smoothstep( .049, .34, distanceHit / env.w );
					let rush: vec3f = mix( vec3f( .104, .152, .073 ), vec3f( .554, .484, .211 ), sat( ( .42 + stalk.z ) + fleck.w ) );
					let emergence: f32 = smoothstep( .09, .47, height + ( .19 * stalk.y ) );
					surfaceColor = mix( surfaceColor, rush * ( .67 + ( .55 * tips ) ), resolved * emergence );
					opacity *= 1. - ( ( resolved * tips ) * ( 1. - bundle ) );

				}

				let coverage: f32 = ( ( ( ( 1. - occlusionWeight ) * ( 1. - smoothstep( -pixelWidth, pixelWidth, clearance ) ) ) * opacity ) * visible ) * ( 1. - smoothstep( 42., 80., cam.z ) );
				groundHit += point * coverage;
				bankColor += surfaceColor * coverage;
				occlusionWeight += coverage;

				if ( occlusionWeight > .998 ) {

					break;

				}

			}

			if ( elevation <= 0. ) {

				break;

			}

			before = max( 0., clearance );
			previous = bank;
			last = reach;

		}

	}

	// The beacon is narrower than the radial spacing of the bank
	// profile. Intersect its shaft independently on the final approach.

	if ( ( ( ( place < .5 ) && ( cam.z < 80. ) ) && ( ray.z > -.54 ) ) && ( ray.z < .39 ) ) {

		let bearing: vec2f = normalize( ray.xy );
		let tip: vec2f = vec2f( -332., -196. ) - cam.xy;
		let along: f32 = dot( tip, bearing );

		if ( ( along > 0. ) && ( along < 410. ) ) {

			let across: f32 = dot( tip, vec2f( bearing.y, -bearing.x ) );
			let side: f32 = abs( across );
			let shaft: f32 = along - sqrt( max( .0, ( 1.34 * 1.34 ) - ( side * side ) ) );
			let level: f32 = cam.z + ( ( shaft * ray.z ) / length( ray.xy ) );
			let radius: f32 = ( 1.36 - ( .06 * max( .0, level - 2.7 ) ) ) + ( .39 * smoothstep( 8.1, 8.4, level ) );
			let aa: f32 = max( .053, ( along * .89 ) / env.w );
			var mask: f32 = 1. - smoothstep( -aa, aa, max( side - radius, max( 2.56 - level, level - 9.12 ) ) );
			mask *= 1. - smoothstep( 42., 80., cam.z );
			mask *= smoothstep( -.54, -.35, ray.z ) * ( 1. - smoothstep( .28, .39, ray.z ) );
			let paint: vec3f = beaconPaint( level, across, aa );
			bankColor = mix( bankColor, paint, mask );
			groundHit = mix( groundHit, cam.xy + ( bearing * shaft ), mask );
			occlusionWeight = mix( occlusionWeight, 1., mask );

		}

	}

	// Profile samples are accumulated premultiplied. Both the material
	// reprojection and the final blend require unweighted hit attributes.

	if ( occlusionWeight > .0001 ) {

		groundHit /= occlusionWeight;
		bankColor /= occlusionWeight;

	}

	sky = cloudSky( sky, cam.xyz, ray, sun, t, place );
	sky = farBanks( sky, cam.xyz, ray, place, 0., .00087 + ( 1. / env.w ) );

	if ( ray.z >= 0. ) {

		let facing: f32 = sat( dot( ray, sun ) );
		let transmission: f32 = 1. - ( .78 * cloudCover( cam.xy + ( ( sun.xy * max( .0, 1080. - cam.z ) ) / sun.z ), t, place ) );
		let aureole: f32 = ( .135 * pow( facing, 26. ) ) + ( .86 * pow( facing, 7600. ) );

		return mix( sky + ( ( vec3f( 1., .844, .63 ) * aureole ) * transmission ), bankColor, occlusionWeight );

	}

	let dist: f32 = cam.z / max( .0001, -ray.z );
	var p: vec2f = cam.xy + ( ray.xy * dist );

	// Reproject oblique land rays to the profile intersection. Evaluate
	// ground materials there, keeping vertical faces for silhouettes.

	var roof: f32 = smoothstep( .031, .28, -ray.z ) * smoothstep( 3., 21., cam.z );
	let shift: vec2f = groundHit - p;
	let trust: f32 = 1. - smoothstep( 6., 21., length( shift ) );
	let lowReeds: f32 = 1. - smoothstep( .0, .5, abs( place - 1. ) );
	let gravelView: f32 = ( 1. - smoothstep( .0, .5, abs( place - 2. ) ) ) * ( 1. - smoothstep( 72., 112., dist ) );
	let gravelRoof: f32 = gravelView * smoothstep( .085, .29, -ray.z );
	roof = max( roof, gravelRoof );
	p += ( ( ( shift * roof ) * occlusionWeight ) * trust ) * ( 1. - ( .84 * lowReeds ) );

	// Each catchment has its own wind bearing and available fetch.

	let marine: f32 = 1. - smoothstep( .0, 1., place );
	let fetch: f32 = mix( .22 + ( ( .23 * sin( 2.4 * place ) ) * sin( 2.4 * place ) ), 1., marine );
	let azimuth: f32 = place * 1.72;
	let axis: vec2f = vec2f( cos( azimuth ), sin( azimuth ) );
	let crosswind: vec2f = vec2f( -axis.y, axis.x );
	let close: f32 = 1. - smoothstep( 12., 148., dist );

	if ( close > 0. ) {

		let lift: f32 = ( wave( vec2f( dot( p, axis ), dot( p, crosswind ) ) / 26.4, t / 6.4, 0. ).z * .49 ) * fetch;
		p += ( ( ray.xy * close ) * lift ) / min( -.1, ray.z );

	}

	var n: vec4f = noiseAt( ( p / 2540. ) + ( noiseAt( p / 9256. ).xy * .39 ) );
	var f: vec4f = noiseAt( p / 174. );
	var g: vec4f = noiseAt( vec2f( ( .82 * p.x ) + ( .57 * p.y ), ( .82 * p.y ) - ( .57 * p.x ) ) / 27.3 );
	let groundSpan: f32 = ( dist * 1.12 ) / env.w;
	var d: f32 = bed( p, place, n, f, groundSpan ) + ( .038 * g.r );

	// Intersect the exposed playa above the water plane. Two relaxed
	// steps resolve the sloping crust between coarse profile samples.

	if ( ( ( ( place > 3.5 ) && ( d < 0. ) ) && ( ray.z < -.12 ) ) && ( cam.z < 410. ) ) {

		let plane: vec2f = p;
		var weight: f32 = smoothstep( .12, .38, -ray.z ) * ( 1. - smoothstep( 230., 410., cam.z ) );
		weight *= 1. - ( ( roof * occlusionWeight ) * trust );

		for ( var j: i32 = 0; j < 2; j = j + 1 ) {

			let lift: f32 = clamp( -d, .0, min( .62 * cam.z, 12. ) );
			p = mix( p, plane + ( ( ray.xy * ( lift / ray.z ) ) * weight ), .71 );
			n = noiseAt( ( p / 2540. ) + ( noiseAt( p / 9256. ).xy * .39 ) );
			f = noiseAt( p / 174. );
			g = noiseAt( vec2f( ( .82 * p.x ) + ( .57 * p.y ), ( .82 * p.y ) - ( .57 * p.x ) ) / 27.3 );
			d = bed( p, place, n, f, groundSpan ) + ( .038 * g.r );

		}

	}

	// Tilted strata break into ledges and isolated stacks at the waterline.

	let cliff: f32 = marine * ( 1. - smoothstep( -592., -487., p.x ) );
	let strataUV: vec2f = vec2f( ( .81 * p.x ) + ( .58 * p.y ), ( .81 * p.y ) - ( .58 * p.x ) );
	let reef: vec4f = crownAt( ( ( strataUV + ( 8. * f.xy ) ) + ( 1.6 * g.xy ) ) / vec2f( 264., 157. ) );
	let ledgeHeight: f32 = ( cliff * smoothstep( -.08, .22, f.z + ( .48 * n.w ) ) ) * smoothstep( .21, .82, reef.x );
	let ledge: f32 = ledgeHeight * ( 1. - smoothstep( 2.1, 5.9, d ) );
	d -= 2.35 * ledge;
	let wind: f32 = sat( ( .54 + n.x ) + ( f.z * .4 ) );
	let windSpace: vec2f = vec2f( dot( p, axis ), dot( p, crosswind ) );
	let shelter: f32 = mix( .36, 1., smoothstep( .06, 2.1, d ) );
	let swell: vec4f = wave( windSpace / 26.4, t / 6.4, 0. );
	let w: vec4f = ( fetch * swell ) + ( ( .32 + ( .33 * fetch ) ) * wave( windSpace / 5.82, t / 5.6, 1. ) );
	let chop: vec2f = ( axis * w.x ) + ( crosswind * w.y );
	let footprint: f32 = groundSpan;

	// Grazing pixels stretch along the line of sight. Remove unresolved
	// slope variance from the reflected ray and broaden the solar lobe.

	let span: f32 = footprint / max( .025, -ray.z );
	let glancing: f32 = 1. - smoothstep( .08, 1.61, span );
	let resolved: f32 = 1. - smoothstep( .06, 3.8, footprint );
	var slope: vec2f = ( ( chop * ( .54 + wind ) ) * resolved ) * shelter;
	slope += ( .034 * ( g.zw + f.xz ) ) * wind;
	let exposed: f32 = smoothstep( -250., -40., p.y ) + smoothstep( 300., 620., p.x );
	let shoal: f32 = 1. - smoothstep( 0., 8., d );
	let tip: vec2f = p - vec2f( -332., -196. );
	let shadow: f32 = ( ( 1. - smoothstep( -52., 39., tip.x ) ) * smoothstep( 0., 55., tip.y ) ) * ( 1. - smoothstep( 0., 350., -tip.x ) );
	let diffract: f32 = ( shadow * ( 1. - smoothstep( -70., 55., tip.x ) ) ) * ( 1. - smoothstep( 102., 332., length( tip ) ) );
	let path: f32 = mix( tip.y + ( .12 * tip.x ), length( tip ), diffract );

	// Incoming swell bends from oblique deep-water fronts toward the
	// normal of the shoal. A shorter packet fans out past the mole.

	let cape: vec2f = ( p - vec2f( -190., -550. ) ) * vec2f( .73, 1. );
	let arc: f32 = length( cape ) + ( .087 * p.x );
	let reach: f32 = ( arc + ( 29. * n.x ) ) + ( 7. * sin( ( .024 * p.x ) + ( .01 * p.y ) ) );
	let phase: f32 = ( .134 * ( ( ( reach + ( 14. * n.x ) ) + ( 7. * n.z ) ) + ( shoal * 6. ) ) ) + ( t * 1.08 );
	let incoming: f32 = mix( cos( phase ) * ( .19 + ( .67 * shoal ) ), cos( ( .175 * path ) - ( t * 1.05 ) ), diffract );
	slope += ( ( ( marine * .023 ) * incoming ) * mix( vec2f( .12, 1. ), normalize( tip + vec2f( .01 ) ), diffract ) ) * ( 1. - ( .7 * shadow ) );

	// Rotate and bend the bed coordinates before thresholding, so broad
	// meadow margins and individual patches do not share lattice axes.

	let bedUV: vec2f = vec2f( ( .798 * p.x ) + ( .603 * p.y ), ( .798 * p.y ) - ( .603 * p.x ) );
	let shoalPatch: vec4f = noiseAt( ( ( bedUV + ( f.xy * 14. ) ) + ( n.zw * 57. ) ) / vec2f( 379., 226. ) );
	let meadowEdge: f32 = ( ( n.z + ( .31 * shoalPatch.y ) ) + ( .16 * f.w ) ) + ( ( .11 * g.x ) * ( 1. - smoothstep( .23, 2., footprint ) ) );
	let grass: f32 = smoothstep( .04, .31, meadowEdge ) * smoothstep( 1., 4., d );
	let sand: vec3f = vec3f( .87, .815, .69 );
	var bottom: vec3f = mix( sand, vec3f( .135, .23, .145 ), grass );
	var stone: f32 = ( ( 1. - smoothstep( 2., 6., d ) ) * ( 1. - smoothstep( -540., -465., p.x ) ) ) * smoothstep( -.13, .14, f.y + ( .47 * g.z ) );
	stone = max( stone, ledge );
	bottom = mix( bottom, vec3f( .132, .178, .14 ), stone );
	var opticalDepth: f32 = max( d, 0. ) / max( .68, -ray.z );

	if ( place < .5 ) {

		if ( ( d > 0. ) && ( d < 15. ) ) {

			// Trace a refracted ray to the local bed and read the spectral
			// focusing channel at the sunward entry point.

			let bent: vec3f = refract( ray, normalize( vec3f( -slope, 1. ) ), .75 );
			var floorPoint: vec2f = p + ( ( bent.xy * d ) / max( .32, -bent.z ) );

			if ( footprint < 1.6 ) {

				// Refine the bottom hit once along the transmitted ray.

				let floorN: vec4f = noiseAt( ( floorPoint / 2540. ) + ( noiseAt( floorPoint / 9256. ).xy * .39 ) );
				let floorF: vec4f = noiseAt( floorPoint / 174. );
				let bedDepth: f32 = bed( floorPoint, place, floorN, floorF, footprint );
				let weight: f32 = ( 1. - smoothstep( .32, 1.6, footprint ) ) * ( 1. - smoothstep( 8., 15., d ) );
				let thickness: f32 = clamp( bedDepth, d * .67, d * 1.35 );
				opticalDepth = mix( opticalDepth, thickness / max( .32, -bent.z ), weight );
				floorPoint = mix( floorPoint, p + ( bent.xy * opticalDepth ), weight );

			}

			let bedPatch: vec4f = noiseAt( floorPoint / 46. );
			let detail: vec4f = noiseAt( floorPoint / vec2f( 4., 12. ) ) * ( 1. - smoothstep( .07, .82, footprint ) );
			let ripple: f32 = sin( ( ( ( floorPoint.y * 14. ) + ( floorPoint.x * 2.7 ) ) + ( 6. * detail.y ) ) + ( 4. * bedPatch.z ) );
			var focus: f32 = 0.;

			if ( footprint < 1.6 ) {

				let entry: vec2f = floorPoint + ( ( sun.xy * d ) * .87 );
				let gain: f32 = ( ( 346. * wave( entry / 26.4, t / 6.4, 0. ).w ) + 128. ) / 52.;
				focus = ( ( gain - 1. ) * .26 ) * ( 1. - smoothstep( .06, .68, footprint ) );

			}

			let meadow: f32 = smoothstep( .04, .28, ( meadowEdge + ( .23 * bedPatch.w ) ) + ( .29 * detail.y ) ) * smoothstep( .88, 3.8, d );
			let exposure: f32 = smoothstep( .0, .48, d ) * ( 1. - smoothstep( 8., 15., d ) );
			bottom = mix( bottom, vec3f( .112, .196, .137 ), ( .74 * meadow ) * exposure );
			let dunes: vec4f = noiseAt( ( floorPoint + ( bedPatch.xy * 1.7 ) ) / vec2f( 16., 6. ) );
			let relief: f32 = ( 1. - smoothstep( .04, .57, footprint ) ) * ( 1. - grass );
			bottom *= 1. + ( ( relief * exposure ) * ( ( .23 * dunes.z ) + ( .11 * dunes.w ) ) );
			bottom *= 1. + ( exposure * ( ( ( ( .13 * bedPatch.x ) + ( .18 * detail.w ) ) + focus ) + ( ( .048 * ripple ) * ( 1. - smoothstep( .06, .32, footprint ) ) ) ) );

		}

		let rubble: f32 = 1. - smoothstep( 10., 21., ( mole( p ) + ( 3. * g.z ) ) + ( 2. * f.w ) );
		bottom = mix( bottom, vec3f( .159, .216, .193 ) + ( .18 * g.w ), rubble );

	}

	var deep: vec3f = vec3f( .012, .095, .15 );
	var absorb: vec3f = vec3f( .38, .16, .135 );

	// Shared offshore eddies provide the background to each outlet jet.

	let delta: f32 = smoothstep( 1., 2., place );
	let drift: vec2f = mix( vec2f( -.49, -.29 ), vec2f( .37, -.63 ), delta ) * t;
	let run: f32 = max( 0., -p.y - mix( 151., 270., delta ) );
	let bend: f32 = mix( 38. - ( run * .86 ), 176. + ( run * .58 ), delta );
	let mouth: f32 = ( ( p.x - bend ) - ( 68. * n.y ) ) - ( 94. * sin( .006 * run ) );
	let gyre: vec4f = noiseAt( ( ( p - drift ) / 7417. ) + vec2f( place * .256, .4 ) );
	var current: vec2f = ( ( ( p + vec2f( 318. * place, 0. ) ) - drift ) + ( vec2f( 57., 22. ) * n.xy ) ) + ( gyre.xy * 312. );
	current += vec2f( p.y * ( .11 + ( .19 * gyre.z ) ), 0. );
	current = mix( current, ( vec2f( mouth / ( 1. + ( run * .002 ) ), p.y ) - drift ) + ( gyre.yx * 152. ), .78 * smoothstep( -112., 156., run ) );
	let eddy: vec4f = noiseAt( current / vec2f( 382., 805. ) );
	let flow: vec4f = noiseAt( ( current + ( eddy.xy * 44. ) ) / vec2f( 720., 2150. ) );
	let silt: f32 = smoothstep( -.27, .34, ( ( ( ( flow.x + ( .35 * flow.y ) ) + ( .19 * eddy.z ) ) - ( .000085 * p.y ) ) - .06 ) + ( .48 * gyre.y ) );

	if ( ( place > .5 ) && ( place < 3.5 ) ) {

		let suspended: f32 = .13 * silt;
		bottom = vec3f( .42, .384, .29 );
		deep = mix( vec3f( .053, .151, .142 ), vec3f( .52, .46, .32 ), suspended * ( 1. - smoothstep( 2.1, 2.9, place ) ) );
		absorb = vec3f( 1.47, 1.05, 1.22 );

	}

	if ( ( place > .5 ) && ( place < 2.5 ) ) {

		let algae: vec4f = noiseAt( ( ( ( p - drift ) + ( gyre.xy * 514. ) ) + ( 144. * n.yx ) ) / 1643. );
		let front: f32 = smoothstep( -.012, .012, ( ( algae.z + ( .13 * eddy.y ) ) + ( .14 * n.z ) ) - ( .00013 * p.x ) );
		let bloom: f32 = smoothstep( .03, .38, ( eddy.w * .25 ) + algae.w ) * front;
		deep = mix( deep, vec3f( .315, .41, .162 ), ( bloom * .35 ) * ( 1. - smoothstep( 786., 2340., run ) ) );
		deep *= .89 + ( .14 * front );

	}

	if ( ( place > .5 ) && ( place < 1.5 ) ) {

		let catchRegion: vec4f = noiseAt( ( p / 12417. ) + vec2f( .127 * place, .367 ) );
		let throat: vec2f = tidalUV( p, n, f, catchRegion );

		// Backtrace ebb flow through the same cross section used by the
		// spill tree. Each active outlet injects its own suspended load.

		let travel: f32 = max( 0., -throat.y - 208. );

		// Resolve the local shelf current separately from the ebb. Jets
		// spread faster across the sheltered shallows and turn offshore.

		let shelfFlow: vec4f = noiseAt( ( ( p - drift ) + ( 88. * eddy.yw ) ) / vec2f( 2177., 1620. ) );
		let coastal: f32 = smoothstep( .0, 376., travel );
		let shallowFan: f32 = smoothstep( -.24, .23, shelfFlow.w + ( .53 * catchRegion.w ) );
		let spread: f32 = 1. + ( ( .003 + ( .007 * shallowFan ) ) * travel );
		let turn: f32 = ( ( .13 + ( .63 * coastal ) ) + ( .96 * shelfFlow.x ) ) + ( .21 * flow.x );
		let inletX: f32 = ( throat.x + ( travel * turn ) ) + ( ( 59. * eddy.z ) * coastal );
		var delivery: f32 = 0.;

		if ( ( travel > 0. ) && ( travel < 2400. ) ) {

			// Integrate a widening kernel at each source. Sparse samples
			// across the shelf otherwise skip over narrow mouths.

			for ( var k: i32 = 0; k < 3; k = k + 1 ) {

				let sourceX: f32 = mix( -826., -14., step( .5, f32( k ) ) ) + ( 724. * step( 1.5, f32( k ) ) );
				let flowDepth: f32 = max( .0, basin( vec2f( sourceX, -210. ) ).r - .25 );

				// Recover the upstream momentum from the first inland
				// cross-section. Off-centre channels turn as the jet expands.

				let leftBank: f32 = basin( vec2f( sourceX - 28., -168. ) ).r;
				let rightBank: f32 = basin( vec2f( sourceX + 28., -168. ) ).r;
				let axisShift: f32 = ( rightBank - leftBank ) * .91;
				let width: f32 = sat( ( leftBank + rightBank ) - .29 );

				// Dilute the jet as its cross section grows. A flood-tide
				// countercurrent cuts a clear filament into its slower flank.

				let radius: f32 = ( ( 24. + ( 45. * flowDepth ) ) * spread ) * ( .64 + ( .63 * width ) );
				let lateral: f32 = ( ( inletX - sourceX ) + ( ( axisShift * travel ) * ( 1. - ( .55 * coastal ) ) ) ) / radius;
				let entrainment: f32 = smoothstep( .22, 1.3, abs( lateral ) );
				let jet: f32 = exp( ( -lateral * lateral ) * ( 1. + ( .82 * eddy.y ) ) );
				let fringe: f32 = ( exp( -abs( lateral ) * .73 ) * entrainment ) * ( .42 + ( .77 * flow.z ) );
				let shear: f32 = ( ( lateral + .64 ) + ( .51 * shelfFlow.y ) ) + ( .23 * eddy.w );
				let intrusion: f32 = exp( ( -19. * shear ) * shear ) * smoothstep( 15., 131., travel );
				let dilution: f32 = 1. / sqrt( .81 + ( .19 * spread ) );
				delivery += ( ( ( flowDepth * ( jet + fringe ) ) * mix( 1.57, 2.95, width ) ) * dilution ) * ( 1. - ( .81 * intrusion ) );

			}

		}

		var ebbLoad: f32 = sat( ( ( delivery * .49 ) + ( .21 * eddy.w ) ) + ( .16 * flow.w ) ) * exp( -travel * ( .0011 + ( .002 * shallowFan ) ) );
		let boundary: f32 = smoothstep( .36 - ( .14 * sat( footprint * .13 ) ), .41 + ( .14 * sat( footprint * .13 ) ), ebbLoad + ( .18 * shelfFlow.z ) );
		ebbLoad = mix( ebbLoad, boundary, .24 * coastal );
		let tidalSea: vec3f = mix( vec3f( .041, .177, .176 ), vec3f( .598, .487, .302 ), ebbLoad );
		deep = mix( deep, tidalSea, .87 * smoothstep( .0, 92., travel ) );
		let offset: f32 = throat.x;
		let influence: f32 = smoothstep( .15, 1.3, d ) * smoothstep( -295., -89., p.y );
		let velocity: f32 = .16 + ( .72 * smoothstep( .22, 2.4, d ) );
		let ebb: vec2f = vec2f( offset, throat.y + ( t * velocity ) );
		let curl: vec4f = noiseAt( ebb / vec2f( 171., 462. ) );
		let ribbons: vec4f = noiseAt( ( ebb + ( curl.xy * 9. ) ) / vec2f( 27., 343. ) );
		let tidalLoad: f32 = smoothstep( -.35, .43, ( curl.x + ( .24 * ribbons.y ) ) + ( .26 * eddy.y ) );
		let channel: vec3f = mix( vec3f( .043, .194, .201 ), vec3f( .39, .349, .221 ), .55 * tidalLoad );
		deep = mix( deep, channel, influence );
		let deposition: f32 = smoothstep( -.34, .26, ( f.z + ( .53 * g.y ) ) + ( .46 * curl.w ) );
		let inland: f32 = smoothstep( -246., -41., throat.y );
		let marshLight: f32 = smoothstep( -.31, .27, ( catchRegion.x + curl.w ) + ( .31 * f.w ) );
		let fines: vec3f = mix( vec3f( .127, .169, .108 ), vec3f( .277, .254, .146 ), deposition );
		let silt: vec3f = mix( vec3f( .061, .154, .147 ), vec3f( .226, .331, .274 ), marshLight );
		bottom = mix( fines, silt, inland );

		// Low-order tributaries hold a deeper optical path through
		// stained water than the clear layer above a coarse mouth bar.

		absorb += inland * vec3f( 1.37, .91, .64 );
		deep = mix( deep, vec3f( .04, .136, .143 ), inland * ( 1. - smoothstep( .25, 1.4, d ) ) );
		slope += ( ( vec2f( ribbons.x, .31 * ribbons.w ) * .031 ) * influence ) * velocity;

	}

	var wetGravel: vec3f = vec3f( 0. );

	if ( ( place > 1.5 ) && ( place < 2.5 ) ) {

		// Sand ribbons and gravel runs fan out with the distributaries.

		let station: f32 = p.y + ( 48. * n.y );
		let spread: f32 = 1. + ( 1.72 * smoothstep( -430., 380., -station ) );
		let lateral: f32 = fanPoint( p, n, f ).x / spread;
		let stream: vec2f = vec2f( lateral, station );
		let strata: vec4f = noiseAt( stream / vec2f( 149., 638. ) );
		let runnels: vec4f = noiseAt( ( stream + ( strata.xy * 12. ) ) / vec2f( 46., 290. ) );
		var bedload: f32 = smoothstep( -.18, .22, strata.y + ( .42 * runnels.w ) );
		let suspendedLoad: vec4f = noiseAt( ( stream + vec2f( 6. * strata.x, 1.12 * t ) ) / vec2f( 83., 880. ) );
		let sampleUV: vec2f = clamp( .5 + ( fanPoint( p, n, f ) / 2048. ), vec2f( .001 ), vec2f( .999 ) );
		let carried: vec4f = transportAt( sampleUV );
		var milk: f32 = smoothstep( .54, .94, ( carried.x + ( .19 * suspendedLoad.y ) ) + ( .12 * runnels.x ) );
		bedload = mix( bedload, 1. - carried.w, .38 * carried.z );

		if ( ( footprint < 1.8 ) && ( d > 0. ) ) {

			// Two finite backtraces crossfade to avoid unbounded shearing
			// between adjacent currents. Each resets only at zero weight.

			let discharge: vec2f = vec2f( .31 + ( ( carried.y - .5 ) * 2.9 ), -1. ) * ( .46 + carried.z );
			let cycle: f32 = fract( t / 9. );
			let fine: vec2f = p + ( 1.9 * g.xy );
			let a: vec4f = noiseAt( ( fine - ( ( 9. * cycle ) * discharge ) ) / vec2f( 26., 55. ) );
			let b: vec4f = noiseAt( ( fine - ( ( 9. * fract( cycle + .5 ) ) * discharge ) ) / vec2f( 26., 55. ) );
			let boil: vec4f = mix( b, a, 1. - abs( ( 2. * cycle ) - 1. ) );
			let clarity: f32 = ( 1. - smoothstep( .19, 1.8, footprint ) ) * smoothstep( .1, 1.17, d );
			milk = sat( milk + ( clarity * ( ( .56 * boil.w ) + ( .32 * boil.x ) ) ) );
			slope += ( clarity * carried.z ) * ( ( .07 * boil.xy ) + ( .81 * chop ) );

		}

		// Gravel splits the approaching thread. Two shear layers draw
		// fines back together in the lee of the emergent head.

		let local: vec2f = p - vec2f( 105., 37. );
		let downstream: f32 = 22. - local.y;
		let width: f32 = ( 4. + ( 8. * smoothstep( -9., 14., downstream ) ) ) - ( 5. * smoothstep( 27., 86., downstream ) );
		let across: f32 = ( ( ( local.x + ( .39 * local.y ) ) + ( 4. * n.z ) ) + ( 3.4 * f.w ) ) + ( 3.9 * sin( local.y * .16 ) );
		let shear: f32 = abs( across ) - width;
		let reach: f32 = smoothstep( -26., 3., downstream ) * ( 1. - smoothstep( 49., 101., downstream ) );
		let layer: f32 = ( exp( -abs( shear ) * .22 ) * reach ) * smoothstep( .03, .46, d );
		let curls: vec4f = noiseAt( vec2f( shear + ( .67 * g.w ), downstream - ( t * 1.3 ) ) / vec2f( 26., 73. ) );
		milk = mix( milk, .72 + ( .45 * curls.z ), layer * .73 );
		slope += layer * ( ( .048 * curls.xy ) + ( .89 * chop ) );

		// Sample the submerged extensions of the actual distributaries.
		// Spread their load across the shelf with distance and cross-current.

		let travel: f32 = max( 0., -p.y - 308. );
		let offshore: f32 = smoothstep( .0, 328., travel );

		// Backtrace the expanding outflow to the mouth. The coastal
		// current bends the tips westward and entrains clear shelf water.

		let stationY: f32 = p.y + travel;
		let mouthUV: vec2f = fanPoint( vec2f( p.x, stationY ), n, f );
		let plumeUV: vec2f = ( p - drift ) + ( 73. * eddy.zw );
		let mixingLayer: vec4f = noiseAt( plumeUV / vec2f( 855., 628. ) );
		let sweep: f32 = travel * ( ( ( .59 * offshore ) + ( .28 * mixingLayer.x ) ) + ( .11 * eddy.w ) );
		let trace: vec2f = mouthUV + vec2f( sweep, 0. );
		var transport: f32 = 0.;

		for ( var j: i32 = -3; j <= 3; j = j + 1 ) {

			let stepX: f32 = f32( j ) * ( 2. + ( .16 * travel ) );
			transport += max( 0., basin( trace + vec2f( stepX, 0. ) ).g - .19 ) * ( 1. - ( .21 * abs( f32( j ) ) ) );

		}

		let cloudLoad: f32 = sat( ( ( transport * .89 ) + ( .24 * mixingLayer.w ) ) + ( .12 * flow.w ) );
		let mixing: f32 = smoothstep( .02, .74, cloudLoad ) * exp( -travel * .0026 );
		let river: f32 = 1. - smoothstep( 262., 459., -p.y );
		bottom = mix( vec3f( .298, .38, .319 ), vec3f( .846, .681, .391 ), bedload );

		// Continue the same clast mix below the wetted perimeter.

		let sorting: f32 = smoothstep( -.28, .29, ( strata.w + ( .69 * runnels.y ) ) + ( .26 * g.x ) );
		wetGravel = mix( vec3f( .436, .43, .359 ), vec3f( .683, .599, .423 ), sorting );
		bottom = mix( wetGravel, bottom, smoothstep( .03, 1.24, d ) );
		let clear: vec3f = mix( vec3f( .024, .218, .268 ), vec3f( .064, .373, .387 ), river + ( .22 * eddy.y ) );
		deep = mix( clear, vec3f( .736, .51, .233 ), mix( mixing, .56 * milk, river ) );
		absorb = vec3f( 1.35, 1.14, 1.26 );

	}

	if ( ( place > 2.5 ) && ( place < 3.5 ) ) {

		let activeBed: vec4f = riverHistory( p, n, f );

		// Backtrace in world metres. Cross-fade two short integrations to
		// avoid stretching parcels indefinitely around the apex.

		let axis: vec2f = normalize( vec2f( p.y, -max( 1., p.x ) ) );
		let current: vec2f = ( axis * ( .54 + ( .81 * smoothstep( .2, 4., d ) ) ) ) + ( .32 * n.zw );
		let cycle: f32 = fract( t / 76. );
		let bend: vec2f = ( p + ( 39. * n.zw ) ) + ( 8. * f.xy );
		let a: vec2f = bend - ( current * ( 76. * ( cycle - .5 ) ) );
		let b: vec2f = bend - ( current * ( 76. * ( fract( cycle + .5 ) - .5 ) ) );
		let strand: vec4f = mix( noiseAt( a / 628. ), noiseAt( b / 628. ), abs( ( 2. * cycle ) - 1. ) );
		let shoaling: f32 = ( 1. - smoothstep( .0, 3.8, d ) ) * ( 1. - smoothstep( .107, .165, activeBed.w ) );
		var suspension: f32 = ( .13 + ( .19 * shoaling ) ) * smoothstep( -.28, .34, strand.y + ( .36 * strand.z ) );
		let relic: f32 = smoothstep( .219, .33, activeBed.w );
		suspension = mix( suspension, .06 + ( .09 * n.w ), relic );
		deep = mix( vec3f( .061, .208, .184 ), vec3f( .554, .467, .298 ), suspension );
		let bedforms: vec4f = noiseAt( bend / 159. );
		let gravel: f32 = smoothstep( -.25, .25, bedforms.x + ( .33 * g.z ) );
		bottom = mix( vec3f( .235, .228, .175 ), mix( vec3f( .497, .433, .309 ), vec3f( .739, .653, .475 ), gravel ), shoaling );
		deep = mix( deep, vec3f( .06, .194, .16 ), relic );
		bottom = mix( bottom, vec3f( .135, .257, .19 ) + ( .087 * f.z ), relic );
		absorb = vec3f( .94, .74, .83 ) + ( relic * .68 );

	}

	if ( place > 3.5 ) {

		let region: vec4f = noiseAt( ( p / 12417. ) + vec2f( .127 * place, .367 ) );
		let pans: vec2f = saltPans( ( ( p + ( 67. * n.xy ) ) + ( 5. * f.xy ) ) + ( ( smoothstep( 530., 2650., length( p ) ) * region.xy ) * 1240. ), n );
		let brine: f32 = smoothstep( -5., 5., pans.x - pans.y );
		deep = mix( vec3f( .021, .076, .048 ), vec3f( .525, .235, .148 ), brine );
		bottom = mix( vec3f( .314, .394, .195 ), vec3f( .94, .73, .47 ), brine );
		absorb = vec3f( 1.45, .82, 1.18 );
		let edge: f32 = 1. - smoothstep( .0, 3.8, d );
		let mat: vec4f = noiseAt( ( p + ( f.yz * 3. ) ) / vec2f( 91., 126. ) );
		bottom = mix( bottom, vec3f( .764, .745, .465 ), edge * smoothstep( -.13, .37, mat.w + n.x ) );
		let saltFlow: vec2f = ( p + ( 61. * n.xy ) ) - ( vec2f( .17, .04 ) * t );
		let brackish: vec4f = noiseAt( saltFlow / vec2f( 744., 452. ) );
		let dense: f32 = smoothstep( -.26, .24, brackish.w + ( .63 * brackish.y ) );
		deep = mix( deep, mix( vec3f( .348, .128, .097 ), vec3f( .853, .457, .29 ), dense ), .56 * brine );

		// A low-density tongue descends from the northern sill. Its
		// widening edge rolls around the submerged spur west of the throat.

		let travel: f32 = 205. - p.y;
		let width: f32 = 12. + ( .19 * max( 0., travel ) );
		let jet: f32 = ( ( ( p.x - 112. ) + ( .44 * travel ) ) + ( 38. * sin( .017 * travel ) ) ) + ( 73. * n.x );
		let shear: vec4f = noiseAt( vec2f( jet + ( 14. * f.x ), travel - ( .63 * t ) ) / vec2f( 128., 491. ) );
		let front: f32 = abs( jet + ( width * ( ( .69 * shear.x ) + ( .18 * f.y ) ) ) ) / width;
		let reach: f32 = smoothstep( -62., 25., travel ) * ( 1. - smoothstep( 185., 479., travel ) );
		let lensCover: f32 = ( ( 1. - smoothstep( .46, 1.14, front ) ) * reach ) * ( 1. - brine );
		let pigment: f32 = smoothstep( -.16, .27, shear.z + ( .29 * f.x ) );
		let bloom: vec3f = mix( vec3f( .067, .234, .149 ), vec3f( .392, .534, .142 ), pigment );
		deep = mix( deep, bloom, lensCover * .61 );
		bottom = mix( bottom, bloom, lensCover * .46 );
		absorb += vec3f( .13, .41, .19 ) * ( 1. - brine );

		// A shallow dense layer settles along the floor. Tilt its upper
		// surface toward the downwind end of each isolated basin.

		let chemocline: f32 = ( ( 2.14 + ( .0021 * p.x ) ) + ( .58 * brackish.w ) ) + ( .13 * mat.y );
		let lower: f32 = smoothstep( .04, 2.4, d - chemocline );
		let concentrate: vec3f = mix( vec3f( .006, .021, .029 ), vec3f( .438, .173, .104 ), brine );
		deep = mix( deep, concentrate, ( .86 * lower ) * ( 1. - ( .91 * lensCover ) ) );
		let brineEddy: vec4f = noiseAt( ( saltFlow + ( 47. * brackish.zw ) ) / vec2f( 217., 598. ) );
		let suspension: f32 = smoothstep( -.07, .22, brineEddy.w + ( .65 * brackish.y ) );
		let lens: f32 = exp( -abs( d - chemocline ) * 1.47 ) * suspension;
		deep = mix( deep, mix( vec3f( .259, .437, .159 ), vec3f( .974, .638, .341 ), brine ), .43 * lens );

	}

	var water: vec3f = mix( deep, bottom, exp( -absorb * opticalDepth ) );
	let gust: vec4f = noiseAt( ( p - ( vec2f( 2.1, .71 ) * t ) ) / 426. );
	slope *= .91 + ( .66 * gust.x );
	let ripples: vec4f = noiseAt( ( windSpace - ( vec2f( .34, .08 ) * t ) ) / vec2f( 1.7, 4.9 ) );
	slope += ( ( shelter * ( 1. - smoothstep( .01, .27, footprint ) ) ) * ( .026 + ( .059 * wind ) ) ) * ( ( ripples.x * axis ) + ( ripples.y * crosswind ) );

	// Reorient a second short spectral band in the moving frame of
	// the current. A fixed drift avoids stretching the field over time.

	if ( span < .54 ) {

		let river: f32 = smoothstep( .5, 1.8, place ) * ( 1. - smoothstep( 3., 4., place ) );
		let stream: f32 = smoothstep( .3, 2.4, d ) * river;
		let flowAxis: vec2f = normalize( mix( vec2f( .29, -1. ), vec2f( 1., .18 ), smoothstep( 2., 3., place ) ) );
		let parcel: vec2f = p - ( ( ( t * .53 ) * river ) * flowAxis );
		let lee: vec2f = normalize( mix( axis, flowAxis, .64 * river ) + vec2f( .17, .13 ) );
		let transverse: vec2f = vec2f( -lee.y, lee.x );
		let packet: vec2f = ( vec2f( dot( parcel, lee ), dot( parcel, transverse ) ) + ( .64 * f.xy ) ) + ( .23 * g.yx );
		let facets: vec2f = wave( packet / vec2f( 3.76, 5.48 ), t / 4.5, 1. ).xy;
		let strength: f32 = ( shelter * ( ( .51 + ( .98 * wind ) ) + ( .51 * stream ) ) ) * ( .86 + ( .67 * gust.y ) );
		slope += ( strength * ( ( facets.x * lee ) + ( facets.y * transverse ) ) ) * ( 1. - smoothstep( .06, .54, span ) );

	}

	let detailWeight: f32 = .16 + ( .84 * glancing );
	slope = mix( slope, slope * detailWeight, smoothstep( .0, .97, 1. + ray.z ) );
	let normal: vec3f = normalize( vec3f( -slope, 1. ) );
	let refl: vec3f = reflect( ray, normal );

	// A grazing pixel spans many short ripples. Use the long wave
	// slope for the bank lookup and retain short facets for glitter.

	let meanWeight: f32 = smoothstep( .045, .76, span );
	let meanSlope: vec2f = mix( slope, ( ( .36 * fetch ) * ( ( axis * swell.x ) + ( crosswind * swell.y ) ) ) * glancing, meanWeight );
	let mirrorRay: vec3f = reflect( ray, normalize( vec3f( -meanSlope, 1. ) ) );
	let fresnel: f32 = .022 + ( .91 * pow( 1. - sat( dot( -ray, normal ) ), 5. ) );
	let group: f32 = smoothstep( -.24, .36, ( n.w + ( .58 * f.z ) ) + ( .18 * sin( ( .027 * p.x ) + ( .019 * p.y ) ) ) );
	water += ( ( ( ( ( vec3f( .005, .009, .007 ) * ( cos( phase ) + ( .54 * cos( ( ( phase * 1.31 ) + f.y ) + ( 3. * n.x ) ) ) ) ) * ( 1. - shadow ) ) * ( 1. - resolved ) ) * group ) * marine ) * shoal;

	if ( place < .5 ) {

		// Outgoing cylindrical wave from the end of the breakwater.

		let radius: f32 = length( tip );
		let around: f32 = ( ( ( .183 * radius ) - ( t * 1.05 ) ) + ( 1.23 * n.w ) ) + ( .37 * f.y );
		let envelope: f32 = exp( -radius * .009 ) * ( 1. - smoothstep( 10., 86., -tip.y ) );
		let primary: f32 = cos( phase ) * ( 1. - shadow );
		let scattered: f32 = cos( around ) * ( .38 + ( .62 * shadow ) );
		water += ( vec3f( .043, .061, .055 ) * envelope ) * ( primary + scattered );

	}

	var radiance: vec3f = mix( vec3f( .79, .86, .89 ), vec3f( .23, .48, .68 ), sat( refl.z ) );

	if ( ( cam.z < 80. ) && ( refl.z > .0 ) ) {

		let clouds: vec3f = cloudSky( radiance, vec3f( p, 0. ), refl, sun, t, place );
		radiance = mix( radiance, clouds, .77 * ( 1. - smoothstep( 42., 80., cam.z ) ) );

	}

	// Test the reflected ray against the same polar profile. At each
	// range account for its offset from the observer after the bounce.

	if ( ( ( cam.z < 80. ) && ( ray.z > -.35 ) ) && ( abs( mirrorRay.z ) < .38 ) ) {

		let along: f32 = length( ray.xy ) * dist;
		let side: vec2f = vec2f( ray.y, -ray.x ) / length( ray.xy );
		let lateral: f32 = dot( mirrorRay.xy, side );
		let startAngle: f32 = asin( clamp( localRay.x / length( localRay.xy ), -1., 1. ) );
		let fade: f32 = smoothstep( -.35, -.18, ray.z ) * ( 1. - smoothstep( 42., 80., cam.z ) );

		// Subtract the horizontal distance to the bounce from each
		// terrain range before tracing the outgoing, roughened ray.

		let reflected: vec3f = vec3f( mirrorRay.xy, abs( mirrorRay.z ) );
		let distant: vec3f = farBanks( radiance, vec3f( p, 0. ), reflected, place, along, .008 + ( .021 * meanWeight ) );
		radiance = mix( radiance, distant, fade );
		let clearSky: vec3f = radiance;

		if ( place < .5 ) {

			let direction: vec2f = normalize( mirrorRay.xy );
			let mark: vec2f = vec2f( -332., -196. ) - p;
			let travel: f32 = dot( mark, direction );
			let across: f32 = dot( mark, vec2f( direction.y, -direction.x ) );
			let level: f32 = ( abs( mirrorRay.z ) * travel ) / length( mirrorRay.xy );

			if ( ( ( travel > 0. ) && ( travel < 360. ) ) && ( abs( across ) < 9. ) ) {

				let blur: f32 = .12 + ( travel * ( .009 + ( .037 * meanWeight ) ) );
				let edge: f32 = max( abs( across ) - 1.21, max( 2.73 - level, level - 9.12 ) );
				let hit: f32 = 1. - smoothstep( -blur, blur, edge );
				let markColour: vec3f = beaconPaint( level, clamp( across, -1., 1. ), blur );
				radiance = mix( radiance, markColour, ( hit * fade ) * min( 1., 1.61 / blur ) );

			}

		}

		for ( var k: i32 = 47; k >= 0; k -= 2 ) {

			let row: f32 = f32( k ) + .5;
			let radius: f32 = bankRange( row );
			let travel: f32 = radius - along;

			if ( travel > 0. ) {

				let offset: f32 = ( lateral * travel ) / radius;
				let u: f32 = .5 + ( ( startAngle + offset ) / 3.14159265 );
				let mirror: vec4f = readBank( vec2f( u, row / 48. ) );
				let thickness: f32 = ( mirror.w * mirror.w ) * 36.;
				let height: f32 = abs( mirrorRay.z ) * travel;
				let blur: f32 = .23 + ( travel * ( .029 + ( .067 * meanWeight ) ) );
				let hit: f32 = smoothstep( .04, .66, thickness ) * ( 1. - smoothstep( thickness - blur, thickness + blur, height ) );
				radiance = mix( radiance, mirror.xyz, hit * fade );

			}

		}

		radiance = mix( radiance, clearSky, .09 + ( .26 * meanWeight ) );

	}

	water = mix( water, radiance, fresnel );
	let cloud: f32 = cloudCover( p + ( ( sun.xy * 1080. ) / sun.z ), t, place );
	let daylight: f32 = 1. - ( .48 * cloud );
	let shine: f32 = sat( dot( refl, sun ) );

	// Approximate the solar lobe by a Gaussian in angle. Add variance
	// from unresolved ripples and preserve its integral as it widens.

	let sharpness: f32 = 1536. - ( 890. * fetch );
	let lost: f32 = smoothstep( .018, .54, span );
	let variance: f32 = ( ( lost * ( .002 + ( .004 * wind ) ) ) * shelter ) + ( .007 * ( 1. - glancing ) );
	let peak: f32 = 1. / ( 1. + ( sharpness * variance ) );
	let flash: f32 = ( pow( shine, sharpness * peak ) * peak ) * resolved;
	water += ( vec3f( 1., .94, .76 ) * daylight ) * ( ( ( 1.48 + ( 1.35 * lost ) ) * flash ) + ( pow( shine, 72. ) * .1 ) );

	// Patch-scale glints remain coherent as short waves disappear
	// beneath a pixel. Integrate their contrast into the broad lobe.

	let sparkle: vec4f = noiseAt( ( ( p - ( vec2f( 1.38, .54 ) * t ) ) + ( 4. * gust.xy ) ) / 52. );
	let flecks: f32 = smoothstep( .15, .43, sparkle.y + ( .36 * gust.w ) );
	let glints: f32 = smoothstep( .18, 1., footprint ) * ( 1. - smoothstep( 2., 6., footprint ) );
	water += ( ( ( vec3f( 1., .945, .81 ) * daylight ) * glints ) * pow( shine, 36. ) ) * ( .018 + ( .25 * flecks ) );
	var foam: f32 = 0.;
	var vessel: vec2f = vec2f( 10000. );

	if ( place < .5 ) {

		let wash: f32 = 1. - smoothstep( .1, 2.25, d );
		let running: vec2f = p + ( vec2f( -2.2, .83 ) * t );
		let packet: vec4f = noiseAt( ( running + ( 31. * n.zw ) ) / vec2f( 306., 172. ) );
		let peel: f32 = ( 1.38 * packet.x ) + ( .51 * sin( ( ( .019 * p.x ) - ( .23 * t ) ) + ( 2. * n.w ) ) );

		// Cross-swell groups interrupt successive fronts at different
		// positions. Stretch residual foam in the shore-normal current.

		let radial: vec2f = normalize( cape + vec2f( .001 ) );
		let alongshore: vec2f = vec2f( -radial.y, radial.x );
		let sets: vec4f = noiseAt( ( running + ( 23. * n.zw ) ) / vec2f( 361., 219. ) );
		let crossSea: f32 = sin( ( dot( p, vec2f( .043, .061 ) ) + ( .71 * t ) ) + ( 2.4 * sets.y ) );
		let rupture: f32 = smoothstep( -.21, .19, ( sets.x + ( .67 * packet.w ) ) + ( .23 * crossSea ) );
		let impactPhase: f32 = ( ( ( ( ( ( phase + ( .89 * crossSea ) ) + ( 2.1 * sets.z ) ) + peel ) + ( 1.6 * n.y ) ) + ( .54 * f.w ) ) + ( .27 * ledge ) ) + ( .57 * sin( ( ( .093 * arc ) + ( .007 * p.x ) ) + ( t * .72 ) ) );
		let age: f32 = fract( impactPhase * .159155 );
		let advance: vec2f = radial;

		// Oscillatory runup and backwash meet continuously at phase zero.

		let driftUV: vec2f = ( p - ( advance * ( 3.4 * cos( impactPhase ) ) ) ) + ( vec2f( -1.23, 1.07 ) * t );
		let lace: f32 = noiseAt( ( driftUV + ( 5. * f.xy ) ) / 46. ).w;
		let pores: f32 = noiseAt( driftUV / 9.3 ).w;
		let breakerDepth: f32 = ( d - ( .84 * packet.w ) ) - ( .48 * f.y );
		let breaking: f32 = smoothstep( .15, .83, d ) * ( 1. - smoothstep( 2.4, 6.8, breakerDepth ) );
		let spill: f32 = smoothstep( -.34, .13, ( packet.z + ( .42 * lace ) ) + ( .18 * f.w ) );
		let crest: f32 = 1. - smoothstep( .018, .089, abs( age - .11 ) );
		let decay: f32 = ( smoothstep( .07, .16, age ) * exp( -4.1 * max( 0., age - .16 ) ) ) * ( 1. - smoothstep( .69, .99, age ) );
		let aeration: f32 = smoothstep( -.23, .25, ( lace + ( .53 * pores ) ) + ( .24 * f.w ) );
		let power: f32 = ( ( mix( .095, .93, cliff ) * ( .57 + ( .51 * group ) ) ) * sat( exposed ) ) * ( 1. - ( .94 * shadow ) );
		let residue: vec2f = ( driftUV + ( 5. * f.xy ) ) + ( radial * ( 2.3 * sin( impactPhase ) ) );
		let trailUV: vec2f = vec2f( dot( residue, radial ), dot( residue, alongshore ) );
		let streak: f32 = smoothstep( -.19, .26, noiseAt( trailUV / vec2f( 123., 29. ) ).z + ( .46 * lace ) );
		let remnant: f32 = ( decay * streak ) * ( ( .32 + ( .71 * aeration ) ) + ( .38 * spill ) );
		let lip: f32 = crest * ( ( .24 + ( .54 * spill ) ) + ( .31 * aeration ) );
		foam = ( power * breaking ) * ( ( lip * ( .06 + ( 1.22 * rupture ) ) ) + ( remnant * ( .48 + ( .92 * rupture ) ) ) );
		foam += ( wash * ( ( .19 + ( .57 * aeration ) ) + ( .12 * pores ) ) ) * ( .14 + ( .86 * sat( exposed ) ) );

		// Entrained foam drains in the lee of exposed ledges. Combine
		// overlapping layers as coverage so the rock can show through.

		let backwash: f32 = noiseAt( ( driftUV + ( 9. * f.xy ) ) / vec2f( 23., 71. ) ).w;
		let drainage: f32 = smoothstep( -.19, .25, backwash + ( .41 * pores ) );
		let rockWash: f32 = ( ( stone * ( wash + ( .32 * breaking ) ) ) * ( .21 + ( .69 * aeration ) ) ) * ( .79 + ( .21 * cos( impactPhase ) ) );
		let covered: f32 = 1. - exp( -1.27 * ( foam + rockWash ) );
		let shelterRock: f32 = smoothstep( .03, .44, ledge ) * ( 1. - smoothstep( .24, 1.42, d ) );
		let openCells: f32 = mix( drainage, .46, smoothstep( .38, 2.44, footprint ) );
		foam = mix( foam + rockWash, ( covered * ( .81 + ( .39 * openCells ) ) ) * ( 1. - ( .62 * shelterRock ) ), cliff );

		// Subsurface bubbles outlive the crest. Carry their scattered
		// light under the draining foam before compositing surface froth.

		let bubbles: f32 = ( power * exp( -abs( breakerDepth - 2.8 ) * .48 ) ) * ( ( .49 + ( .38 * decay ) ) + ( .39 * backwash ) );
		water = mix( water, vec3f( .39, .732, .704 ), sat( bubbles ) * .58 );

		// A reflected train meets the incident swell at the rock armour.

		let wallGap: f32 = mole( p ) - 9.;

		if ( abs( wallGap ) < 42. ) {

			let reflected: f32 = ( phase + ( .41 * wallGap ) ) + ( .31 * lace );
			let rebound: f32 = sin( reflected ) + ( .57 * sin( phase + ( .8 * lace ) ) );
			let side: f32 = smoothstep( -7., 8., tip.y - ( .29 * min( 0., tip.x ) ) );
			let washWidth: f32 = ( 3.9 + ( 2.6 * rebound ) ) + ( 1.6 * pores );
			let spray: f32 = 1. - smoothstep( .0, 7., wallGap - washWidth );
			foam += ( spray * ( .24 + ( .46 * aeration ) ) ) * ( .49 + ( .51 * side ) );
			water += ( ( vec3f( .034, .074, .072 ) * rebound ) * exp( -abs( wallGap ) * .082 ) ) * ( 1. - smoothstep( 27., 42., wallGap ) );

		}

		let outbound: vec2f = p - vec2f( mod_float_float( ( t * 5.2 ) + 296., 2600. ) - 480., -274. );
		let inbound: vec2f = vec2f( 1., -1. ) * ( vec2f( 690. - mod_float_float( t * 4.1, 2400. ), 525. ) - p );
		let returning: f32 = step( dot( inbound, inbound ), dot( outbound, outbound ) );
		vessel = mix( outbound, inbound, returning );
		let trail: vec2f = wake( vessel, mix( 5.2, 4.1, returning ), g.w, footprint );
		foam += trail.x;
		water += trail.y * vec3f( .62, .95, 1. );

	}

	var land: vec3f = mix( sand * .68, sand, smoothstep( .05, .95, -d ) );
	land = mix( land, vec3f( .285, .256, .214 ) + ( .22 * g.y ), stone * ( 1. - smoothstep( 1., 4., -d ) ) );
	var trees: f32 = smoothstep( .92, 2.6, ( ( -d + ( 1.9 * n.z ) ) + f.x ) + g.x );
	land = mix( land, mix( vec3f( .102, .183, .092 ), vec3f( .41, .428, .228 ), sat( ( .38 + n.w ) + f.y ) ), trees );

	if ( ( place > .5 ) && ( place < 3.5 ) ) {

		let marsh: f32 = smoothstep( .04, .74, ( -d + ( .49 * f.w ) ) + ( .53 * n.z ) );
		let mud: f32 = smoothstep( .15, .55, ( -d + ( .68 * n.y ) ) + ( .37 * f.y ) );
		let reed: vec3f = mix( vec3f( .115, .21, .139 ), vec3f( .39, .357, .236 ), sat( ( .29 + ( 1.25 * n.x ) ) + ( .54 * f.y ) ) );
		land = mix( vec3f( .32, .288, .234 ), reed, marsh );
		land = mix( land, mix( vec3f( .455, .432, .362 ), vec3f( .195, .29, .198 ), mud ), .43 * ( 1. - smoothstep( 2., 2.8, place ) ) );
		land *= 1. + ( ( .18 * noiseAt( p / 6.4 ).w ) * ( 1. - smoothstep( .4, 3., footprint ) ) );

	}

	if ( ( place > .5 ) && ( place < 1.5 ) ) {

		var tuft: vec4f = noiseAt( ( p + ( f.xy * 1.6 ) ) / vec2f( 12., 17. ) );
		tuft *= 1. - smoothstep( .15, 2.4, footprint );
		let patchwork: vec4f = noiseAt( ( ( p + ( 113. * n.xy ) ) + ( 13. * f.zw ) ) / vec2f( 549., 383. ) );
		let lush: f32 = smoothstep( .12, 1.12, ( -d + patchwork.z ) + ( .14 * f.y ) );
		let dormant: f32 = smoothstep( -.17, .29, ( patchwork.x + ( .49 * n.z ) ) + ( .17 * g.z ) );
		let canopyTone: vec3f = mix( vec3f( .148, .251, .139 ), vec3f( .361, .352, .22 ), dormant );
		land = mix( land, canopyTone * ( ( .92 + ( .48 * patchwork.w ) ) + ( .32 * tuft.w ) ), .63 * lush );
		let resolvedTuft: f32 = 1. - smoothstep( .17, 1.8, mix( footprint, min( span, 3. ), .53 ) );
		let clump: f32 = tussocks( p, f ) * resolvedTuft;
		let lee: f32 = tussocks( p + ( sun.xy * 1.7 ), f ) * resolvedTuft;

		// A clump can obscure the ground behind it. Project the top
		// and middle of the rush bed along the local viewing direction.

		var overhang: f32 = 0.;

		if ( ( ( d < .32 ) && ( resolvedTuft > .0 ) ) && ( ray.z > -.92 ) ) {

			let parallax: vec2f = ray.xy * ( .83 / max( .21, -ray.z ) );
			let upper: f32 = tussocks( p - parallax, f );
			let middle: f32 = tussocks( p - ( .49 * parallax ), f );
			overhang = max( smoothstep( .57, .98, upper ), smoothstep( .36, .84, middle ) );
			overhang *= resolvedTuft * ( 1. - smoothstep( .03, .32, d ) );

		}

		let highWater: f32 = ( ( -d + ( .12 * f.y ) ) + ( .09 * tuft.w ) ) + ( .14 * clump );
		let mouth: f32 = 1. - smoothstep( 68., 226., abs( ( p.y + 210. ) + ( 105. * n.z ) ) );
		let wetMeadow: f32 = smoothstep( .15, .55, highWater ) * ( 1. - smoothstep( .65, 1.04, highWater ) );
		let pasture: f32 = smoothstep( -.17, .23, ( patchwork.y + ( .54 * n.w ) ) + ( .26 * f.w ) );
		let wrack: f32 = 1. - smoothstep( .018, .056, abs( highWater - .13 ) );
		let reeds: f32 = smoothstep( -.19, .13, ( tuft.y + f.w ) + ( .67 * n.x ) );
		var stems: vec3f = mix( vec3f( .217, .25, .124 ), vec3f( .398, .374, .219 ), reeds );
		stems *= ( .84 + ( .71 * tuft.w ) ) + ( .32 * g.z );
		let mud: vec3f = mix( vec3f( .44, .401, .316 ), vec3f( .314, .246, .174 ), smoothstep( .0, .32, highWater ) );
		let mudFlat: f32 = ( 1. - smoothstep( .12, .43, highWater + ( .12 * patchwork.x ) ) ) * ( 1. - ( .52 * smoothstep( .35, 2.1, footprint ) ) );
		let pioneer: vec3f = mix( vec3f( .363, .304, .172 ), vec3f( .157, .271, .134 ), smoothstep( .21, .56, highWater ) );
		land = mix( mix( pioneer, land, smoothstep( .39, .83, highWater ) ), mud, mudFlat );
		let sod: vec3f = mix( vec3f( .135, .226, .121 ), vec3f( .268, .269, .142 ), dormant );
		land = mix( land, sod, ( ( 1. - mouth ) * .69 ) * ( 1. - smoothstep( .15, .55, highWater ) ) );
		let rushBed: vec3f = mix( vec3f( .203, .327, .137 ), vec3f( .462, .398, .194 ), pasture );
		land = mix( land, rushBed, ( wetMeadow * ( 1. - mouth ) ) * .63 );
		land *= 1. - ( ( .18 * wrack ) * mouth );
		water = mix( water, mud, ( .28 * mouth ) * ( 1. - smoothstep( .04, .31, d ) ) );
		let fringe: f32 = 1. - smoothstep( .15, .83, abs( d ) );
		let shade: f32 = fringe * max( 0., lee - clump );
		land = mix( land, stems * ( .79 + ( .55 * clump ) ), fringe * clump ) * ( 1. - ( .51 * shade ) );
		land = mix( land, canopyTone * ( .97 + ( .39 * patchwork.w ) ), smoothstep( 4., 13., footprint ) * .88 );
		water = mix( water, stems, clump * ( 1. - smoothstep( .0, .17, d ) ) ) * ( 1. - ( .46 * shade ) );
		let blades: vec3f = stems * ( ( .79 + ( .41 * tuft.x ) ) + ( .24 * overhang ) );
		land = mix( land, blades, overhang * .69 );
		water = mix( water, blades, overhang * .63 );

	}

	if ( ( place > 1.5 ) && ( place < 2.5 ) ) {

		let gravel: f32 = 1. - smoothstep( .09, .96, ( -d + ( .56 * n.z ) ) + ( .17 * f.w ) );
		let wash: vec2f = fanPoint( p, n, f );
		let driftLines: vec4f = noiseAt( ( wash + ( 6. * f.zw ) ) / vec2f( 37., 312. ) );
		let coarse: vec4f = noiseAt( ( wash + ( 4.5 * g.xw ) ) / vec2f( 11., 79. ) );
		let ridge: f32 = driftLines.z + ( ( .43 * coarse.x ) * ( 1. - smoothstep( .4, 2., footprint ) ) );
		let litter: f32 = 1. - smoothstep( .01, .069, abs( ridge - .12 ) );
		let dry: vec3f = vec3f( .594, .493, .351 ) * ( 1. + ( .32 * ridge ) );
		var pebbles: vec3f = mix( wetGravel, dry, smoothstep( .07, .87, -d + ( .34 * ridge ) ) );
		pebbles *= 1. - ( ( .26 * litter ) * ( 1. - smoothstep( .15, .83, footprint ) ) );
		let damp: f32 = smoothstep( 265., 529., abs( wash.x ) ) * ( 1. - smoothstep( .72, 1.54, -d ) );
		let willow: vec3f = mix( vec3f( .214, .297, .133 ), vec3f( .417, .35, .209 ), sat( ( .42 + n.z ) + f.x ) );
		land = mix( land, willow, damp );

		if ( ( footprint < .43 ) && ( abs( d ) < 1.8 ) ) {

			pebbles = filteredGravel( pebbles, p, -d, footprint, ray.xy, ray.z );

		}

		land = mix( land, pebbles, max( gravel, 1. - smoothstep( .0, .49, -d ) ) );

	}

	if ( ( place > 2.5 ) && ( place < 3.5 ) ) {

		// The alpha byte changes semantics at a cutoff. Suppress false
		// scrolls where the footprint straddles two migration epochs.

		let sampleStep: vec2f = vec2f( max( .84, footprint * .57 ), 0. );
		var age: f32 = riverHistory( p, n, f ).w;
		let westEast: vec2f = vec2f( riverHistory( p - sampleStep, n, f ).w, riverHistory( p + sampleStep, n, f ).w );
		let southNorth: vec2f = vec2f( riverHistory( p - sampleStep.yx, n, f ).w, riverHistory( p + sampleStep.yx, n, f ).w );
		let variation: f32 = max( abs( westEast.x - westEast.y ), abs( southNorth.x - southNorth.y ) );
		let continuous: f32 = 1. - smoothstep( .007, .032, variation );
		age = mix( age, .25 * ( ( ( westEast.x + westEast.y ) + southNorth.x ) + southNorth.y ), .65 * continuous );
		let oldBelt: f32 = smoothstep( .243, .292, age ) * ( 1. - smoothstep( .72, .86, age ) );
		let drained: f32 = smoothstep( .53, 1.31, -d + ( .15 * f.z ) );
		let scrub: f32 = smoothstep( .26, .64, age + ( .29 * f.x ) );
		let wet: f32 = smoothstep( .03, .41, age ) * ( 1. - smoothstep( .14, .46, -d ) );
		land = mix( land, mix( vec3f( .179, .128, .097 ), vec3f( .275, .319, .118 ), sat( ( .37 + f.z ) + n.x ) ), wet );
		land = mix( land, mix( vec3f( .384, .302, .211 ), vec3f( .143, .255, .087 ), scrub ), .32 * smoothstep( .25, .39, age ) );

		// Ridge crests dry before the neighbouring swale. Preserve the
		// old arcs through the succession from sedge to open woodland.

		let sedge: vec3f = mix( vec3f( .132, .184, .103 ), vec3f( .439, .368, .202 ), drained );
		let grass: f32 = smoothstep( -.28, .25, ( n.z + ( .69 * f.z ) ) + .17 );
		land = mix( land, sedge * ( ( .94 + ( .23 * f.y ) ) + ( .22 * g.w ) ), oldBelt * ( .36 + ( .44 * grass ) ) );
		let bar: f32 = ( continuous * smoothstep( .004, .016, age ) ) * ( 1. - smoothstep( .079, .121, age ) );
		let scroll: f32 = sin( ( ( ( 284. * age ) + ( 1.31 * f.y ) ) + ( 3.1 * n.x ) ) + ( 1.37 * n.z ) );
		let swale: f32 = smoothstep( .25, .82, scroll + ( .39 * f.z ) );
		let alluvium: vec3f = mix( vec3f( .71, .638, .48 ), vec3f( .44, .381, .264 ), swale );
		let bench: f32 = 1. - smoothstep( .43, 1.34, ( ( -d + ( 1.34 * n.z ) ) + ( .48 * f.w ) ) + ( .25 * swale ) );
		land = mix( land, alluvium * ( ( .89 + ( .14 * g.z ) ) + ( .13 * f.w ) ), bar * bench );
		let bluff: f32 = ( continuous * smoothstep( .151, .178, age ) ) * ( 1. - smoothstep( .227, .244, age ) );
		land = mix( land, vec3f( .268, .193, .129 ) + ( .084 * f.w ), ( bluff * bench ) * smoothstep( -.21, .17, f.x + n.w ) );

		// Stranded trunks and root forks. Filter their coverage across
		// the pixel and displace the ground shadow away from the sun.

		if ( ( ( footprint < 2. ) && ( bar > 0. ) ) && ( abs( d ) < 1.6 ) ) {

			let cell: vec2f = floor( p / 18. );
			let seed: vec4f = noiseAt( cell * .173 );
			let local: vec2f = ( p - ( 18. * ( cell + .5 ) ) ) - ( 6. * seed.xy );
			let angle: f32 = seed.z * 3.9;
			let limb: vec2f = vec2f( cos( angle ), sin( angle ) ) * ( 3.52 + ( 2.4 * seed.w ) );
			let fork: vec2f = ( .78 * limb ) + ( .57 * vec2f( -limb.y, limb.x ) );
			let trunk: f32 = min( line( local, -limb, limb ), line( local, .23 * limb, fork ) + .11 );
			let width: f32 = max( .093, .64 * footprint );
			let lodged: f32 = ( ( bar * bench ) * smoothstep( -.08, .12, seed.y + ( .42 * f.z ) ) ) * ( 1. - smoothstep( 1., 2., footprint ) );
			let trunkShadow: f32 = line( local + ( .65 * sun.xy ), -limb, limb );
			land *= 1. - ( ( .72 * lodged ) * ( 1. - smoothstep( .22, .37 + width, trunkShadow ) ) );
			let bark: f32 = 1. - smoothstep( .21 - width, .21 + width, trunk );
			land = mix( land, vec3f( .34, .227, .139 ) + ( .19 * seed.z ), ( bark * lodged ) * min( 1., .32 / width ) );

		}

	}

	if ( place > 3.5 ) {

		let rim: f32 = ( ( -d + ( .38 * f.y ) ) + ( .14 * g.z ) ) + ( 1.45 * n.w );
		let drainage: f32 = abs( ( n.y + ( .12 * f.x ) ) + ( .025 * g.w ) );
		let terrace: f32 = ( ( rim + ( 6. * n.x ) ) + ( 1.3 * f.w ) ) + ( 6. * n.z );
		let fan: f32 = smoothstep( .015, .115, drainage ) * smoothstep( -52., 552., -p.x + ( 365. * n.w ) );
		let evaporite: f32 = smoothstep( -.27, .14, ( n.y + ( .49 * n.z ) ) + ( .34 * f.w ) );
		var crust: f32 = smoothstep( .15, .63, rim ) * ( 1. - smoothstep( 1.7, 5. + ( 8. * evaporite ), terrace ) );
		crust *= .31 + ( .69 * evaporite );

		// Two former high stands. The older shelf retains dark fines,
		// interrupted where runoff breaks through its raised rim.

		let strand: f32 = ( rim + ( 2.6 * fan ) ) + ( .76 * noiseAt( p / 286. ).y );
		let seam: f32 = min( abs( strand - 3.7 ), abs( strand - 8.3 ) );
		let pond: f32 = 1. - smoothstep( .24, 1.96, abs( strand - 5.3 ) );
		let apron: f32 = 1. - smoothstep( 5., 16., terrace );
		land = mix( vec3f( .396, .341, .235 ), vec3f( .664, .565, .455 ), smoothstep( .4, 2., rim ) );
		land = mix( land, vec3f( .924, .92, .865 ), crust * ( .88 + ( .12 * sin( 12. * rim ) ) ) );
		land = mix( land, vec3f( .39, .436, .447 ), ( apron * smoothstep( 1., 6., rim ) ) * ( .43 + ( .56 * n.z ) ) );
		let minerals: vec4f = noiseAt( ( ( p + ( 27. * n.xy ) ) + ( f.zw * 5. ) ) / vec2f( 182., 351. ) );
		let salt: f32 = smoothstep( .5, 4., rim ) * fan;
		land = mix( land, vec3f( .76, .792, .784 ) + ( .12 * minerals.w ), salt );

		if ( ( d < 0. ) && ( footprint < 3. ) ) {

			let plate: vec2f = ( ( p + ( 79. * n.zw ) ) + ( 8.1 * f.zw ) ) + ( 1.9 * g.xy );
			let crack: f32 = saltCracks( plate / 13., .033 + ( .045 * footprint ) );
			let brackish: f32 = smoothstep( .12, 1., rim ) * ( 1. - smoothstep( 8., 17., terrace ) );
			land *= 1. - ( ( ( ( crack * .31 ) * brackish ) * smoothstep( -.19, .25, ( minerals.x + f.z ) + .08 ) ) * ( 1. - smoothstep( .19, 3., footprint ) ) );
			land += ( vec3f( .09, .078, .061 ) * minerals.y ) * brackish;

		}

		// Porous salt rafts and wet gypsum collect on exposed ledges.

		let brash: vec4f = noiseAt( ( ( p + ( 4. * f.xy ) ) + ( 1.6 * g.zw ) ) / vec2f( 26., 39. ) );
		let ledges: f32 = 1. - smoothstep( .19, 1.48, abs( ( d + .56 ) + ( .31 * minerals.w ) ) );
		let fineSalt: f32 = 1. - smoothstep( .17, 1.94, footprint );
		let gypsum: f32 = smoothstep( -.27, .34, ( ( brash.w * fineSalt ) + ( .64 * f.z ) ) + ( ( .32 * g.z ) * fineSalt ) );
		let ridge: f32 = ledges * ( .37 + ( .63 * smoothstep( -.16, .19, minerals.x + ( .36 * f.y ) ) ) );
		let crystals: vec3f = mix( vec3f( .441, .395, .323 ), vec3f( .946, .922, .786 ), gypsum );
		let scarpShade: f32 = smoothstep( .84, 1.24, rim ) * ( 1. - smoothstep( 1.32, 2.4, rim ) );
		land *= 1. - ( ( .29 * scarpShade ) * evaporite );
		land = mix( land, crystals, ridge * ( .31 + ( .37 * fineSalt ) ) );
		water = mix( water, crystals, ( ridge * gypsum ) * ( 1. - smoothstep( .02, .29, d ) ) );
		let fines: f32 = smoothstep( -.19, .21, ( minerals.x + ( .57 * n.z ) ) + ( .34 * f.w ) );
		let panMud: vec3f = mix( vec3f( .443, .417, .374 ), vec3f( .632, .556, .422 ), fines );
		land = mix( land, panMud, ( pond * ( .23 + ( .62 * fines ) ) ) * ( 1. - ( .81 * fan ) ) );
		land *= ( .98 - ( ( ( ( .22 * ( 1. - smoothstep( .03, .46, seam ) ) ) * apron ) * ( 1. - fan ) ) * fines ) ) + ( .18 * n.w );

	}

	if ( place < .5 ) {

		let wall: f32 = mole( p );
		let joint: vec2f = p - vec2f( -418., -186. );
		let station: f32 = dot( joint, normalize( vec2f( 86., -10. ) ) );
		let along: f32 = min( 0., dot( joint, normalize( vec2f( 218., 152. ) ) ) ) + max( 0., station );
		let gap: f32 = 1. - smoothstep( .0, .032, abs( fract( along / 8.5 ) - .5 ) );
		let cobble: f32 = noiseAt( p / 6.2 ).w;
		let armor: vec3f = vec3f( .274, .268, .258 ) + ( .28 * cobble );
		var paving: vec3f = vec3f( .69, .66, .59 ) * ( ( 1. - ( .52 * gap ) ) + ( .13 * cobble ) );
		let coping: f32 = 1. - smoothstep( .21, .57, abs( wall - 3.4 ) );
		paving += vec3f( .19 ) * coping;
		land = mix( land, mix( armor, paving, 1. - smoothstep( 3.6, 4.1, wall ) ), 1. - smoothstep( 8., 11., wall + ( 2.7 * cobble ) ) );
		let beacon: f32 = length( tip );
		let beaconShadow: f32 = line( tip, vec2f( 0. ), -sun.xy * 9. );
		land *= 1. - ( .46 * ( 1. - smoothstep( .7, 1.8, beaconShadow ) ) );
		land = mix( land, vec3f( .87, .86, .75 ), 1. - smoothstep( 1.65, 2.25, beacon ) );
		land = mix( land, vec3f( .71, .185, .092 ), 1. - smoothstep( .62, 1.32, beacon ) );
		let wetStone: f32 = smoothstep( 5.3, 9., ( wall + ( 1.6 * cobble ) ) + ( .91 * sin( phase ) ) );
		land *= 1. - ( ( .31 * wetStone ) * ( 1. - smoothstep( 10., 14., wall ) ) );
		let capShadow: f32 = line( p, vec2f( -424., -189. ), vec2f( -335., -200. ) );
		land *= 1. - ( .31 * ( 1. - smoothstep( .5, 2.4, capShadow ) ) );
		trees *= smoothstep( 9., 14., wall );

	}

	let bare: f32 = ( cliff * smoothstep( .16, .53, ledgeHeight ) ) * ( 1. - smoothstep( 1.86, 3.8, -d ) );
	let faceLight: f32 = sat( dot( ( reef.yz * 2. ) - vec2f( 1. ), vec2f( .78, .62 ) ) );
	land = mix( land, vec3f( .261, .249, .219 ) * ( ( .57 + ( .82 * faceLight ) ) + ( .53 * g.w ) ), bare );
	trees *= 1. - bare;
	let climate: vec4f = noiseAt( ( p / 9820. ) + vec2f( .132 * place, .46 ) );
	let climateWeight: f32 = smoothstep( 530., 1750., length( p ) );
	land *= 1. + ( climateWeight * ( ( .46 * climate.y ) + ( .24 * climate.z ) ) );
	let leaf: vec4f = noiseAt( p / vec2f( 23., 26. ) );
	let sunward: vec4f = noiseAt( ( p + vec2f( .73, 1.15 ) ) / vec2f( 23., 26. ) );
	let crown: f32 = smoothstep( -.19, .17, leaf.w + ( .32 * g.y ) );
	let occlusion: f32 = smoothstep( -.13, .14, sunward.w + ( .32 * g.y ) );
	let canopy: f32 = 1. + ( ( ( ( .39 * crown ) - ( .44 * occlusion ) ) + ( .22 * leaf.z ) ) * ( 1. - smoothstep( 1., 8., footprint ) ) );
	land *= ( ( 1. + ( .15 * g.w ) ) + ( .17 * f.x ) ) + ( .16 * n.y );

	if ( place < .5 ) {

		land *= mix( 1., canopy, max( trees, stone ) );

	}

	if ( ( d < -.25 ) && ( place < 3.5 ) ) {

		let tree: vec4f = stand( p, n );
		var cover: f32 = woodland( p, place, -d, n, f ) * ( 1. - bare );

		if ( place < .5 ) {

			cover *= smoothstep( 10., 17., mole( p ) );

		}

		let visibleTree: f32 = 1. - smoothstep( 1.7, 4.6, footprint );
		var mask: f32 = cover * mix( .58, smoothstep( .06, .32, tree.x ), visibleTree );
		let crownNormal: vec3f = normalize( vec3f( ( 2. * tree.yz ) - vec2f( 1. ), .67 ) );
		let diffuse: f32 = sat( dot( crownNormal, sun ) );
		var foliage: vec3f = mix( vec3f( .065, .139, .085 ), vec3f( .275, .366, .138 ), mix( .5, tree.w, visibleTree ) );
		let filtered: f32 = 1. - smoothstep( 1.5, 4.1, footprint );
		foliage *= mix( 1., ( .56 + diffuse ) + ( .39 * g.w ), filtered );
		let caster: vec4f = stand( p + ( sun.xy * 5.4 ), n );
		let upper: vec4f = stand( p + ( sun.xy * 10.8 ), n );
		let obstruction: f32 = max( caster.x - .15, upper.x - .39 ) - tree.x;
		var shade: f32 = ( cover * visibleTree ) * smoothstep( -.06, .31, obstruction );

		if ( place > 2.5 ) {

			// Low sun picks out individual crowns even at survey scale.

			let back: f32 = smoothstep( -.41, .56, dot( ( tree.yz * 2. ) - 1., normalize( sun.xy ) ) );
			foliage *= mix( vec3f( .54, .65, .76 ), vec3f( 1.16, 1.14, 1.02 ), mix( .5, back, filtered ) );
			land *= 1. - ( .27 * cover );
			shade = max( shade, ( cover * filtered ) * smoothstep( .04, .44, obstruction ) );
			mask = max( mask, ( cover * filtered ) * smoothstep( .08, .38, tree.x ) );

		}

		land = mix( land, foliage, mask ) * mix( vec3f( 1. ), vec3f( .39, .48, .61 ), shade );

	}

	// Compare occupied height with the sun ray at a footprint-sized step.
	// This includes bare banks, low reed beds and the tops of tree crowns.

	if ( d < 1.6 ) {

		let strideM: f32 = clamp( footprint * 2., 3.8, 28. );
		let lit: vec2f = p + ( normalize( sun.xy ) * strideM );
		let litN: vec4f = noiseAt( ( lit / 2540. ) + ( noiseAt( lit / 9256. ).xy * .39 ) );
		let litF: vec4f = noiseAt( lit / 174. );
		let rise: f32 = -bed( lit, place, litN, litF, footprint );
		let wood: f32 = 1. - smoothstep( 3., 4., place );
		let leafHeight: f32 = wood * mix( 1.65, 7.8, marine );
		let here: f32 = max( 0., -d ) + ( ( leafHeight * smoothstep( .43, 1.56, -d + ( .51 * f.x ) ) ) * ( .83 + f.w ) );
		let there: f32 = max( 0., rise ) + ( ( leafHeight * smoothstep( .43, 1.56, rise + ( .51 * litF.x ) ) ) * ( .83 + litF.w ) );
		var grade: f32 = ( here - there ) / strideM;
		var shadeAmount: f32 = smoothstep( .0, .54, -grade );

		if ( ( place > 1.5 ) && ( place < 2.5 ) ) {

			let gravelSlope: f32 = smoothstep( .05, .81, abs( d ) );
			grade *= gravelSlope;
			shadeAmount *= gravelSlope;

		}

		land *= 1. + ( .19 * clamp( grade * 2., -.8, 1. ) );
		land = mix( land, land * vec3f( .54, .65, .76 ), shadeAmount );
		water *= 1. - ( ( .31 * shadeAmount ) * ( 1. - smoothstep( .0, 1.6, d ) ) );

	}

	var margin: f32 = .05;

	if ( ( place > 2.5 ) && ( place < 3.5 ) ) {

		margin += min( .31, .137 * footprint );

	}

	if ( ( place > .5 ) && ( place < 1.5 ) ) {

		// Integrate muddy edges over the visible width of a pixel.

		margin += min( .49, .169 * footprint );
		let wet: f32 = smoothstep( -.43, .04, d );
		land = mix( land, mix( vec3f( .149, .205, .135 ), vec3f( .386, .327, .234 ), 1. - smoothstep( 40., 169., abs( p.y + 210. ) ) ), wet * smoothstep( .72, 2.4, footprint ) );

	}

	var col: vec3f = mix( land, mix( water, vec3f( .98 ), sat( foam * .89 ) ), smoothstep( -margin, margin, d ) );

	if ( ( place > .5 ) && ( place < 1.5 ) ) {

		let distant: f32 = smoothstep( 2.4, 8., footprint ) * ( 1. - smoothstep( .85, 2.1, d ) );
		let inundation: f32 = smoothstep( -.43, 1.24, d );
		let canopyMean: vec3f = mix( vec3f( .169, .234, .148 ), vec3f( .31, .279, .184 ), sat( ( .42 + n.x ) + n.w ) );
		col = mix( col, mix( canopyMean, water, inundation ), distant * .84 );

	}

	if ( ( ( place < .5 ) && ( length( vessel ) < 12. ) ) && ( d > .2 ) ) {

		let width: f32 = 1.83 * ( 1. - smoothstep( .48, 6.5, vessel.x ) );
		let hull: f32 = max( abs( vessel.x ) - 5.8, abs( vessel.y ) - width );
		let aa: f32 = clamp( footprint * .61, .065, 2. );
		let cabin: f32 = max( abs( vessel.x + .44 ) - 1.96, abs( vessel.y ) - 1.15 );
		let shade: f32 = line( vessel, vec2f( -5.3, -1.37 ), vec2f( 2.4, -1.37 ) );
		col *= .51 + ( .49 * smoothstep( 1.71 - aa, 1.71 + aa, shade ) );
		let deck: vec3f = mix( vec3f( .943, .931, .842 ), vec3f( .081, .172, .181 ), 1. - smoothstep( -aa, aa, cabin ) );
		col = mix( col, deck, 1. - smoothstep( -aa, aa, hull ) );

	}

	let illumination: vec3f = mix( vec3f( 1.05, 1.021, .975 ), vec3f( .743, .822, .922 ), cloud );
	col *= mix( illumination, vec3f( 1. ), fresnel * smoothstep( .0, .35, d ) );

	if ( place > 3.5 ) {

		// Compress the brightest mineral faces together to retain hue
		// and variation in unshaded gypsum instead of clipping to white.

		let brightest: f32 = max( col.r, max( col.g, col.b ) );
		let high: f32 = max( .0, brightest - .69 );
		col *= ( min( .69, brightest ) + ( high / ( 1. + ( 3.45 * high ) ) ) ) / max( .001, brightest );

	}

	// Lift midtones with a shoulder that retains bright surf and salt.

	let gain: f32 = mix( 1.19, 1.83, smoothstep( .0, 1., place ) * ( 1. - smoothstep( 3., 4., place ) ) );
	col = ( col * gain ) / ( vec3f( 1. ) + ( max( col, vec3f( 0. ) ) * ( gain - 1. ) ) );
	let topView: f32 = roof * ( 1. - smoothstep( -.8, .14, d ) );
	occlusionWeight *= 1. - max( topView, gravelRoof * trust );

	return mix( mix( col, sky, max( smoothstep( 3500., 24000., dist ), 1. - smoothstep( 0., .021, -ray.z ) ) ), bankColor, occlusionWeight );

}
`
