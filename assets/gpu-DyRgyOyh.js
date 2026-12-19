import"./three.core-BkCwB-2w.js";import{Ht as e}from"./three.webgpu-JlT9n-Db.js";import{Ct as t,Xc as n,_d as r,ad as i,gu as a,ji as o,lc as s,ld as c,pd as l,qu as u,sc as d,zd as f}from"./three.tsl-DNG-aDn0.js";import{A as p,D as m,E as h,S as g,_,a as v,c as y,d as b,g as x,n as S,o as C,r as w,u as T,x as E}from"./light-field-C1OynrZ6.js";var D=`fn waterySurface(coord:vec2f,val_waPlume:vec4f,val_waPlumeBox:vec4f,val_waMistBox:vec4f,val_waJet0:vec4f,val_waMist0:vec4f,val_waJet1:vec4f,val_waMist1:vec4f,val_waJet2:vec4f,val_waMist2:vec4f,val_waJet3:vec4f,val_waMist3:vec4f,val_waJet4:vec4f,val_waMist4:vec4f,val_waJet5:vec4f,val_waMist5:vec4f,val_waJet6:vec4f,val_waMist6:vec4f,val_waJet7:vec4f,val_waMist7:vec4f,val_waSoilA:vec4f,val_waSoilB:vec4f,val_waLift0:vec4f,val_waLift1:vec4f,val_waLift2:vec4f,val_waLift3:vec4f,val_waLift4:vec4f,val_waLift5:vec4f,val_waSolar:vec4f,val_waLightA:vec4f,val_waLightB:vec4f,val_waLightC:vec4f,val_waTouch:vec4f,val_waBody0:vec4f,val_waMove0:vec4f,val_waBody1:vec4f,val_waMove1:vec4f,val_waBody2:vec4f,val_waMove2:vec4f,val_waBody3:vec4f,val_waMove3:vec4f,val_waDrift:vec4f,val_waFilter:vec4f,val_waPhase:vec4f,val_waTiles:vec4f,val_waBedTexel:vec4f,val_waPool:vec4f,val_waBankBounds:vec4f,val_waPort:vec4f,val_waDynamics:vec4f,val_waSurvey:vec4f,val_waVolume:vec4f,val_waOptions:vec4f,val_waMedium:vec4f,val_waBox0:vec4f,val_waBox1:vec4f,val_waBox2:vec4f,val_waBox3:vec4f,val_waPlane0:vec4f,val_waPlane1:vec4f,val_waPlane2:vec4f,val_waPlane3:vec4f,val_waReservoirDepth:vec4f,val_waCurrent0:vec4f,val_waCurrent1:vec4f,val_waCurrent2:vec4f,val_waCurrent3:vec4f,val_waOrigin:vec4f,val_waGrain:vec4f,val_waSection:vec4f,val_waInside:vec4f,val_waCut0:vec4f,val_waCut1:vec4f,val_waCut2:vec4f,val_waCut3:vec4f,val_waCutBed:vec4f,val_waEye:vec4f,val_waLens:vec4f,val_waClip:vec4f,val_waFrame:mat3x3f,val_waSun:vec4f,val_waTone:vec4f,val_waSky:vec4f,val_waLight:vec4f,val_waAir:vec4f,val_waOpt:vec4f,val_waMotion:vec4f,val_waClock:vec4f,val_waBounds:vec4f,val_waMap:vec4f,val_waBandA:vec4f,val_waBandB:vec4f,val_waBandC:vec4f,val_waHitA:vec4f,val_waHitB:vec4f,val_waHitC:vec4f,val_waHitD:vec4f,val_waHitE:vec4f,val_waHitF:vec4f,val_waShore0:vec4f,val_waShore1:vec4f,val_waShore2:vec4f,val_waShore3:vec4f,val_waShoreRange:vec4f,val_waShoreState:vec4f,val_waHollow0:vec4f,val_waHollow1:vec4f,val_waHollow2:vec4f,val_waHollow3:vec4f,val_waHollowLevel0:vec4f,val_waHollowLevel1:vec4f,val_waHollowLevel2:vec4f,val_waHollowLevel3:vec4f,val_waOccC0:vec4f,val_waOccU0:vec4f,val_waOccV0:vec4f,val_waOccC1:vec4f,val_waOccU1:vec4f,val_waOccV1:vec4f,val_waTransit:vec4f,val_waInspect:vec4f,val_waChart:vec4f,val_waWashBox:vec4f,val_waWashState:vec4f,val_waFetch:vec4f,val_waTurnA:vec4f,val_waTurnB:vec4f,waRays:texture_2d<f32>,waRaysS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler,waColour:texture_2d<f32>,waColourS:sampler,waMirror:texture_2d<f32>,waMirrorS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler,waBed:texture_2d<f32>,waBedS:sampler,waBedDepth:texture_depth_2d,waSheet:texture_2d<f32>,waSheetS:sampler,waSheetDepth:texture_depth_2d,waDepth:texture_depth_2d,waField:texture_2d<f32>,waFieldS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler)->vec4f{
waPlume=val_waPlume;
waPlumeBox=val_waPlumeBox;
waMistBox=val_waMistBox;
waJet0=val_waJet0;
waMist0=val_waMist0;
waJet1=val_waJet1;
waMist1=val_waMist1;
waJet2=val_waJet2;
waMist2=val_waMist2;
waJet3=val_waJet3;
waMist3=val_waMist3;
waJet4=val_waJet4;
waMist4=val_waMist4;
waJet5=val_waJet5;
waMist5=val_waMist5;
waJet6=val_waJet6;
waMist6=val_waMist6;
waJet7=val_waJet7;
waMist7=val_waMist7;
waSoilA=val_waSoilA;
waSoilB=val_waSoilB;
waLift0=val_waLift0;
waLift1=val_waLift1;
waLift2=val_waLift2;
waLift3=val_waLift3;
waLift4=val_waLift4;
waLift5=val_waLift5;
waSolar=val_waSolar;
waLightA=val_waLightA;
waLightB=val_waLightB;
waLightC=val_waLightC;
waTouch=val_waTouch;
waBody0=val_waBody0;
waMove0=val_waMove0;
waBody1=val_waBody1;
waMove1=val_waMove1;
waBody2=val_waBody2;
waMove2=val_waMove2;
waBody3=val_waBody3;
waMove3=val_waMove3;
waDrift=val_waDrift;
waFilter=val_waFilter;
waPhase=val_waPhase;
waTiles=val_waTiles;
waBedTexel=val_waBedTexel;
waPool=val_waPool;
waBankBounds=val_waBankBounds;
waPort=val_waPort;
waDynamics=val_waDynamics;
waSurvey=val_waSurvey;
waVolume=val_waVolume;
waOptions=val_waOptions;
waMedium=val_waMedium;
waBox0=val_waBox0;
waBox1=val_waBox1;
waBox2=val_waBox2;
waBox3=val_waBox3;
waPlane0=val_waPlane0;
waPlane1=val_waPlane1;
waPlane2=val_waPlane2;
waPlane3=val_waPlane3;
waReservoirDepth=val_waReservoirDepth;
waCurrent0=val_waCurrent0;
waCurrent1=val_waCurrent1;
waCurrent2=val_waCurrent2;
waCurrent3=val_waCurrent3;
waOrigin=val_waOrigin;
waGrain=val_waGrain;
waSection=val_waSection;
waInside=val_waInside;
waCut0=val_waCut0;
waCut1=val_waCut1;
waCut2=val_waCut2;
waCut3=val_waCut3;
waCutBed=val_waCutBed;
waEye=val_waEye;
waLens=val_waLens;
waClip=val_waClip;
waFrame=val_waFrame;
waSun=val_waSun;
waTone=val_waTone;
waSky=val_waSky;
waLight=val_waLight;
waAir=val_waAir;
waOpt=val_waOpt;
waMotion=val_waMotion;
waClock=val_waClock;
waBounds=val_waBounds;
waMap=val_waMap;
waBandA=val_waBandA;
waBandB=val_waBandB;
waBandC=val_waBandC;
waHitA=val_waHitA;
waHitB=val_waHitB;
waHitC=val_waHitC;
waHitD=val_waHitD;
waHitE=val_waHitE;
waHitF=val_waHitF;
waShore0=val_waShore0;
waShore1=val_waShore1;
waShore2=val_waShore2;
waShore3=val_waShore3;
waShoreRange=val_waShoreRange;
waShoreState=val_waShoreState;
waHollow0=val_waHollow0;
waHollow1=val_waHollow1;
waHollow2=val_waHollow2;
waHollow3=val_waHollow3;
waHollowLevel0=val_waHollowLevel0;
waHollowLevel1=val_waHollowLevel1;
waHollowLevel2=val_waHollowLevel2;
waHollowLevel3=val_waHollowLevel3;
waOccC0=val_waOccC0;
waOccU0=val_waOccU0;
waOccV0=val_waOccV0;
waOccC1=val_waOccC1;
waOccU1=val_waOccU1;
waOccV1=val_waOccV1;
waTransit=val_waTransit;
waInspect=val_waInspect;
waChart=val_waChart;
waWashBox=val_waWashBox;
waWashState=val_waWashState;
waFetch=val_waFetch;
waTurnA=val_waTurnA;
waTurnB=val_waTurnB;
return vec4f(waShade(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS,waSheetDepth,waDepth,waColour,waColourS,waNoise,waNoiseS,waBubbles,waBubblesS,waEnv,waEnvS,waAirProbe,waAirProbeS,waBedDepth,waBed,waBedS,waRays,waRaysS,waMirror,waMirrorS,coord),1.);
}
var<private> waPlume:vec4f;
var<private> waPlumeBox:vec4f;
var<private> waMistBox:vec4f;
var<private> waJet0:vec4f;
var<private> waMist0:vec4f;
var<private> waJet1:vec4f;
var<private> waMist1:vec4f;
var<private> waJet2:vec4f;
var<private> waMist2:vec4f;
var<private> waJet3:vec4f;
var<private> waMist3:vec4f;
var<private> waJet4:vec4f;
var<private> waMist4:vec4f;
var<private> waJet5:vec4f;
var<private> waMist5:vec4f;
var<private> waJet6:vec4f;
var<private> waMist6:vec4f;
var<private> waJet7:vec4f;
var<private> waMist7:vec4f;
var<private> waSoilA:vec4f;
var<private> waSoilB:vec4f;
var<private> waLift0:vec4f;
var<private> waLift1:vec4f;
var<private> waLift2:vec4f;
var<private> waLift3:vec4f;
var<private> waLift4:vec4f;
var<private> waLift5:vec4f;
var<private> waSolar:vec4f;
var<private> waLightA:vec4f;
var<private> waLightB:vec4f;
var<private> waLightC:vec4f;
var<private> waTouch:vec4f;
var<private> waBody0:vec4f;
var<private> waMove0:vec4f;
var<private> waBody1:vec4f;
var<private> waMove1:vec4f;
var<private> waBody2:vec4f;
var<private> waMove2:vec4f;
var<private> waBody3:vec4f;
var<private> waMove3:vec4f;
var<private> waDrift:vec4f;
var<private> waFilter:vec4f;
var<private> waPhase:vec4f;
var<private> waTiles:vec4f;
var<private> waBedTexel:vec4f;
var<private> waPool:vec4f;
var<private> waBankBounds:vec4f;
var<private> waPort:vec4f;
var<private> waDynamics:vec4f;
var<private> waSurvey:vec4f;
var<private> waVolume:vec4f;
var<private> waOptions:vec4f;
var<private> waMedium:vec4f;
var<private> waBox0:vec4f;
var<private> waBox1:vec4f;
var<private> waBox2:vec4f;
var<private> waBox3:vec4f;
var<private> waPlane0:vec4f;
var<private> waPlane1:vec4f;
var<private> waPlane2:vec4f;
var<private> waPlane3:vec4f;
var<private> waReservoirDepth:vec4f;
var<private> waCurrent0:vec4f;
var<private> waCurrent1:vec4f;
var<private> waCurrent2:vec4f;
var<private> waCurrent3:vec4f;
var<private> waOrigin:vec4f;
var<private> waGrain:vec4f;
var<private> waSection:vec4f;
var<private> waInside:vec4f;
var<private> waCut0:vec4f;
var<private> waCut1:vec4f;
var<private> waCut2:vec4f;
var<private> waCut3:vec4f;
var<private> waCutBed:vec4f;
var<private> waEye:vec4f;
var<private> waLens:vec4f;
var<private> waClip:vec4f;
var<private> waFrame:mat3x3f;
var<private> waSun:vec4f;
var<private> waTone:vec4f;
var<private> waSky:vec4f;
var<private> waLight:vec4f;
var<private> waAir:vec4f;
var<private> waOpt:vec4f;
var<private> waMotion:vec4f;
var<private> waClock:vec4f;
var<private> waBounds:vec4f;
var<private> waMap:vec4f;
var<private> waBandA:vec4f;
var<private> waBandB:vec4f;
var<private> waBandC:vec4f;
var<private> waHitA:vec4f;
var<private> waHitB:vec4f;
var<private> waHitC:vec4f;
var<private> waHitD:vec4f;
var<private> waHitE:vec4f;
var<private> waHitF:vec4f;
var<private> waShore0:vec4f;
var<private> waShore1:vec4f;
var<private> waShore2:vec4f;
var<private> waShore3:vec4f;
var<private> waShoreRange:vec4f;
var<private> waShoreState:vec4f;
var<private> waHollow0:vec4f;
var<private> waHollow1:vec4f;
var<private> waHollow2:vec4f;
var<private> waHollow3:vec4f;
var<private> waHollowLevel0:vec4f;
var<private> waHollowLevel1:vec4f;
var<private> waHollowLevel2:vec4f;
var<private> waHollowLevel3:vec4f;
var<private> waOccC0:vec4f;
var<private> waOccU0:vec4f;
var<private> waOccV0:vec4f;
var<private> waOccC1:vec4f;
var<private> waOccU1:vec4f;
var<private> waOccV1:vec4f;
var<private> waTransit:vec4f;
var<private> waInspect:vec4f;
var<private> waChart:vec4f;
var<private> waWashBox:vec4f;
var<private> waWashState:vec4f;
var<private> waFetch:vec4f;
var<private> waTurnA:vec4f;
var<private> waTurnB:vec4f;
fn read_waRays(waRays:texture_2d<f32>,waRaysS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waRays,waRaysS,vec2f(q.x,1.-q.y),m);}
fn read_waBubbles(waBubbles:texture_2d<f32>,waBubblesS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waBubbles,waBubblesS,q,m);}
fn read_waBank(waBank:texture_2d<f32>,waBankS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waBank,waBankS,q,m);}
fn read_waAirProbe(waAirProbe:texture_2d<f32>,waAirProbeS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waAirProbe,waAirProbeS,vec2f(q.x,1.-q.y),m);}
fn read_waColour(waColour:texture_2d<f32>,waColourS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waColour,waColourS,vec2f(q.x,1.-q.y),m);}
fn read_waMirror(waMirror:texture_2d<f32>,waMirrorS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waMirror,waMirrorS,vec2f(q.x,1.-q.y),m);}
fn read_waHistory(waHistory:texture_2d<f32>,waHistoryS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waHistory,waHistoryS,vec2f(q.x,1.-q.y),m);}
fn read_waBed(waBed:texture_2d<f32>,waBedS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waBed,waBedS,vec2f(q.x,1.-q.y),m);}
fn read_waBedDepth(waBedDepth:texture_depth_2d,q:vec2f)->f32{let wh=vec2i(textureDimensions(waBedDepth));return textureLoad(waBedDepth,clamp(vec2i(vec2f(q.x,1.-q.y)*vec2f(wh)),vec2i(0),wh-1),0);}
fn read_waSheet(waSheet:texture_2d<f32>,waSheetS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waSheet,waSheetS,vec2f(q.x,1.-q.y),m);}
fn read_waSheetDepth(waSheetDepth:texture_depth_2d,q:vec2f)->f32{let wh=vec2i(textureDimensions(waSheetDepth));return textureLoad(waSheetDepth,clamp(vec2i(vec2f(q.x,1.-q.y)*vec2f(wh)),vec2i(0),wh-1),0);}
fn read_waDepth(waDepth:texture_depth_2d,q:vec2f)->f32{let wh=vec2i(textureDimensions(waDepth));return textureLoad(waDepth,clamp(vec2i(vec2f(q.x,1.-q.y)*vec2f(wh)),vec2i(0),wh-1),0);}
fn read_waField(waField:texture_2d<f32>,waFieldS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waField,waFieldS,q,m);}
fn read_waEnv(waEnv:texture_2d<f32>,waEnvS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waEnv,waEnvS,q,m);}
fn read_waNoise(waNoise:texture_2d<f32>,waNoiseS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waNoise,waNoiseS,q,m);}
fn read_waAtlas(waAtlas:texture_2d_array<f32>,waAtlasS:sampler,q:vec2f,layer:f32,m:f32)->vec4f{return textureSampleLevel(waAtlas,waAtlasS,q,i32(layer),m);}
fn waterBedFocus( irradiance: vec2f, column: f32, energy: f32 ) -> f32 {
	let nearWeight: f32 = smoothstep( .012, .19, column );
	let swell: f32 = smoothstep( .13, 1.67, column );
	let blur: f32 = max( .0, column - .61 );
	let response: vec2f = vec2f( .26 + ( .82 * swell ), 1.83 / ( 1. + ( ( 1.78 * blur ) * blur ) ) );
	let flux: vec2f = vec2f(1.) + ( ( ( irradiance - vec2f(1.) ) * response ) * nearWeight );
	return clamp( ( flux.x * flux.y ) - 1., -.86, 2.4 ) * clamp( energy, .0, 1. );
}
fn waDistance(waDepth:texture_depth_2d, q: vec2f ) -> f32 {
	var d: f32 = read_waDepth(waDepth, q );
	if ( waOpt.w > .5 ) {
		d = 1. - d;
	}
	return waClip.x / ( ( 1. - d ) + ( d * ( waClip.x / waClip.y ) ) );
}
fn waView( q: vec2f ) -> vec3f {
	return waFrame * vec3f( ( q - waLens.zw ) / waLens.xy, -1. );
}
fn waProject( p: vec3f ) -> vec2f {
	let v: vec3f = transpose( waFrame ) * ( p - waEye.xyz );
	return waLens.zw + ( ( waLens.xy * v.xy ) / max( .0001, -v.z ) );
}
fn waMargin( q: vec2f ) -> f32 {
	let k: vec2f = min( q, vec2f( 1. ) - q );
	return smoothstep( .001, .043, min( k.x, k.y ) );
}
// Periodic, C1-continuous quadratic B-spline through three atlas slices.
fn waSample(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32 ) -> vec4f {
	let q: vec2f = p * scale;
	let a: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.x, lod );
	let b: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.y, lod );
	let c: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.z, lod );
	let u: f32 = .5 - frames.w;
	let v: f32 = .5 + frames.w;
	let rays: vec4f = ( b + ( ( a - b ) * ( ( .5 * u ) * u ) ) ) + ( ( c - b ) * ( ( .5 * v ) * v ) );
	return ( ( rays * 255. ) - vec4f( 128., 128., 128., .0 ) ) / vec4f( 346., 346., 1., 52. );
}
fn waLocalWeather(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f ) -> vec4f {
	if ( waFetch.z <= .0 ) {
		return vec4f( waMotion.z, waMotion.z, waMotion.w, 1. );
	}
	let q: vec2f = ( p - waFetch.xy ) * abs( waFetch.zw );
	var w: vec4f = vec4f( .0 );
	if ( waFetch.w < .0 ) {
		w = read_waBank(waBank,waBankS, q, .0 );
	} else {
		w = read_waSheet(waSheet,waSheetS, q, .0 );
	}
	return vec4f( w.xy * 2., w.zw );
}
fn waWindBand(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32, turn: vec4f ) -> vec4f {
	var anchor: vec2f = waOrigin.xy;
	if ( scale == waTiles.y ) {
		anchor = waOrigin.zw;
	}
	if ( waFetch.z <= .0 ) {
		return waSample(waAtlas,waAtlasS, p + anchor, frames, scale, lod );
	}
	let q: vec2f = vec2f( ( turn.x * p.x ) - ( turn.y * p.y ), ( turn.y * p.x ) + ( turn.x * p.y ) ) + anchor;
	let a: vec4f = waSample(waAtlas,waAtlasS, q, frames, scale, lod );
	let b: vec4f = waSample(waAtlas,waAtlasS, vec2f( -q.y, q.x ), frames, scale, lod );
	let g: vec2f = ( a.xy * turn.z ) + ( vec2f( b.y, -b.x ) * turn.w );
	return vec4f( ( turn.x * g.x ) + ( turn.y * g.y ), ( turn.x * g.y ) - ( turn.y * g.x ), ( a.zw * turn.z ) + ( b.zw * turn.w ) );
}
fn waMoving(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, flow: vec2f, lod: f32 ) -> vec4f {
	if ( dot( flow, flow ) < .00001 ) {
		return waWindBand(waAtlas,waAtlasS, p, waBandB, waTiles.y, lod, waTurnB );
	}
	let a: f32 = fract( waPhase.y );
	let b: f32 = fract( a + .5 );
	let u: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( a - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let v: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( b - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let w: f32 = abs( ( 2. * a ) - 1. );
	return mix( u, v, ( w * w ) * ( 3. - ( 2. * w ) ) );
}
fn waSite(waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> vec4f {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let a: vec4f = read_waField(waField,waFieldS, waMap.xy + ( clamp( q, vec2f( 0. ), vec2f( 1. ) ) * ( vec2f( 1. ) - ( 2. * waMap.xy ) ) ), 0. );
	return vec4f( waMotion.xy + ( ( ( a.xy * 255. ) - vec2f( 128. ) ) * ( ( waMap.w * waMap.z ) / 127. ) ), a.z * waMap.w, a.w );
}
fn waBeach(waBank:texture_2d<f32>,waBankS:sampler, p: vec2f ) -> vec4f {
	if ( waBankBounds.z <= 0. ) {
		return vec4f( 1., 0., 0., 0. );
	}
	let uv: vec2f = ( p - waBankBounds.xy ) * waBankBounds.zw;
	let edges: vec2f = min( uv, vec2f( 1. ) - uv );
	let cover: f32 = smoothstep( .0, .022, min( edges.x, edges.y ) );
	let q: vec4f = read_waBank(waBank,waBankS, uv, 0. );
	return mix( vec4f( 1., 0., 0., 0. ), vec4f( ( ( q.xyz * 255. ) - vec3f( 128. ) ) / 127., q.w ), cover );
}
fn waWash(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f, d: f32 ) -> f32 {
	let t: f32 = waClock.x;
	let f: f32 = sin( ( ( ( 3.51858377 * t ) + ( 7.82 * d ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 ) );
	let g: f32 = sin( ( ( ( 4.71238898 * t ) + ( 11.7 * d ) ) - ( p.x * 2.15 ) ) + ( p.y * 1.61 ) );
	return ( ( ( .66 * f ) + ( .34 * g ) ) * ( .005 + ( .019 * waLocalWeather(waBank,waBankS,waSheet,waSheetS, p ).x ) ) ) * waPort.w;
}
// A small speed-dependent drawdown joins the bulge immediately
// upstream of a stone. The surface sampler uses the same metres.
fn waHead( v: vec2f ) -> f32 {
	return .0032 - ( .022 * min( .66, dot( v, v ) ) );
}
fn waWaterY(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> f32 {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let edges: vec2f = min( q, vec2f( 1. ) - q );
	var history: f32 = 0.;
	if ( waDynamics.x > .0 ) {
		history = read_waHistory(waHistory,waHistoryS, q, 0. ).x * smoothstep( .0, .04, min( edges.x, edges.y ) );
	}
	let d: f32 = waBeach(waBank,waBankS, p ).x;
	let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
	let swell: f32 = waWindBand(waAtlas,waAtlasS, p - waPhase.zw, waBandA, waTiles.x, 0., waTurnA ).z;
	let site: vec4f = waSite(waField,waFieldS, p );
	let velocity: vec2f = site.xy;
	let ripple: f32 = waMoving(waAtlas,waAtlasS, p, velocity, 0. ).z;
	var gain: f32 = 1.;
	if ( waFetch.z > .0 ) {
		gain = .19 + ( .9 * min( 1.47, weather.y ) );
	}
	var h: f32 = ( ( swell * ( .00032 + ( .00038 * weather.x ) ) ) + ( ( ripple * .00012 ) * gain ) ) * mix( .43, 1., smoothstep( .0, .53, d ) );
	let wake: f32 = waDrift.w * clamp( site.z, .0, 1. );
	h += ( ( waDrift.z * waHead( velocity ) ) * max( wake, 1. - smoothstep( .19, .62, d ) ) ) - ( .0042 * wake );
	let lip: f32 = ( .0036 * waPort.w ) * exp( -abs( d ) / .021 );
	return ( waEye.w + history ) + ( waOpt.y * ( ( h + lip ) + ( waWash(waBank,waBankS,waSheet,waSheetS, p, d ) * ( 1. - smoothstep( .09, .89, d ) ) ) ) );
}
fn waGridPoint(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, coord: vec2f ) -> vec4f {
	let s: vec2f = ( coord * 2. ) - vec2f( 1. );
	let q: vec2f = s * s;
	let p: vec2f = waEye.xz + ( s * ( vec2f( .21 ) + ( q * ( vec2f( 2.4 ) + ( q * ( vec2f( 8. ) + ( q * 56. ) ) ) ) ) ) );
	return vec4f( p.x, waWaterY(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS, p ), p.y, 1. );
}
fn waLightRipples(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, flow: vec2f, lod: f32 ) -> vec4f {
	let a: f32 = fract( waSolar.y );
	let b: f32 = fract( a + .5 );
	let u: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( a - .5 ) * .81 ) ), waLightB, waTiles.y, lod, waTurnB );
	let v: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( b - .5 ) * .81 ) ), waLightB, waTiles.y, lod, waTurnB );
	let w: f32 = abs( ( 2. * a ) - 1. );
	return mix( u, v, ( w * w ) * ( 3. - ( 2. * w ) ) );
}
fn waSkyLight(waEnv:texture_2d<f32>,waEnvS:sampler, d: vec3f, level: f32 ) -> vec3f {
	let direction: vec3f = normalize( vec3f( d.x, max( .0002, d.y ), d.z ) );
	var c: vec3f = mix( waSky.rgb, waAir.rgb, smoothstep( .04, .83, direction.y ) );
	if ( waSky.w > 0. ) {
		let uv: vec2f = vec2f( ( atan2( direction.x, -direction.z ) * .159154943 ) + .5, ( asin( direction.y ) * .318309886 ) + .5 );
		let env: vec3f = read_waEnv(waEnv,waEnvS, uv, level ).rgb;
		c = mix( c, env, waSky.w );
	}
	return c;
}
fn waPulse( p: vec2f, hit: vec4f, width: f32 ) -> vec2f {
	if ( ( hit.z < 0. ) || ( hit.z > 3.1 ) ) {
		return vec2f( 0. );
	}
	let delta: vec2f = p - hit.xy;
	let r: f32 = max( length( delta ), .0001 );
	let age: f32 = hit.z;
	let k: f32 = r - ( age * .71 );
	let envelope: f32 = exp( ( ( -k * k ) / ( .004 + ( .041 * age ) ) ) - ( age * 1.3 ) );
	let phase: f32 = ( k * ( 51. - ( 6. * age ) ) ) - ( age * 4. );
	let fade: f32 = ( 1. - smoothstep( .012, .065, width ) ) * smoothstep( .001, .064, r );
	return delta * ( ( ( ( ( sin( phase ) * envelope ) * hit.w ) * fade ) * .19 ) / r );
}
fn waDrops(waNoise:texture_2d<f32>,waNoiseS:sampler, p: vec2f, t: f32, width: f32 ) -> vec3f {
	let seed: vec4f = read_waNoise(waNoise,waNoiseS, ( floor( p ) + vec2f( .5 ) ) * .00390625, 0. );
	let epoch: f32 = floor( t + seed.z );
	let jitter: vec2f = fract( seed.xy + ( vec2f( .47540984, .73224044 ) * epoch ) );
	let delta: vec2f = fract( p ) - mix( vec2f( .343 ), vec2f( .657 ), jitter );
	let r: f32 = length( delta );
	let age: f32 = fract( t + seed.z );
	let k: f32 = r - ( .439 * age );
	let wave: f32 = ( sin( 94. * k ) + ( .38 * sin( 148. * k ) ) ) * exp( ( ( -378. * k ) * k ) - ( 2.54 * age ) );
	let visibility: f32 = ( smoothstep( .0, .038, age ) * ( 1. - smoothstep( .77, 1., age ) ) ) * ( 1. - smoothstep( .009, .034, width ) );
	let azimuth: f32 = dot( delta, vec2f( .51, -.86 ) ) / max( .001, r );
	let lobe: f32 = .18 + ( ( .82 * azimuth ) * azimuth );
	var rim: f32 = ( exp( ( ( -3720. * k ) * k ) - ( 2.17 * age ) ) * visibility ) * lobe;
	rim += ( .65 * exp( ( ( -700. * r ) * r ) - ( 14. * age ) ) ) * visibility;
	let slope: vec2f = delta * ( ( ( wave * smoothstep( .004, .056, r ) ) * ( 1. - smoothstep( .264, .344, r ) ) ) / ( max( .006, r ) * ( 1. + ( 13. * width ) ) ) );
	return vec3f( slope * visibility, rim );
}
// A projected step can cross the receiver and the edge of the frame
// together. Clip the last bracket in homogeneous space before discarding
// the ray. This also handles off-centre lenses and reflections.
fn waLastVisible( origin: vec3f, ray: vec3f, distanceLimit: f32 ) -> f32 {
	let o: vec3f = transpose( waFrame ) * ( origin - waEye.xyz );
	let v: vec3f = transpose( waFrame ) * ray;
	let low: vec2f = waLens.zw - ( waClip.zw * .25 );
	let high: vec2f = ( vec2f( 1. ) - waLens.zw ) - ( waClip.zw * .25 );
	let a: vec2f = waLens.xy * o.xy;
	let b: vec2f = waLens.xy * v.xy;
	let nearEdge: vec2f = ( a - ( low * o.z ) ) / max( vec2f( .0000001 ), ( low * v.z ) - b );
	let farEdge: vec2f = ( -a - ( high * o.z ) ) / max( vec2f( .0000001 ), ( high * v.z ) + b );
	let edge: vec2f = min( nearEdge, farEdge );
	return clamp( min( edge.x, edge.y ), .0, distanceLimit );
}
// Resolve only geometry above the plane. Misses and occluded samples
// fade to the host's environment rather than picking up the river bed.
fn waTrace(waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler, origin: vec3f, ray: vec3f, travel: f32, waterLevel: f32 ) -> vec4f {
	let eyeRay: vec3f = transpose( waFrame ) * ray;
	if ( ( ( eyeRay.z > .55 ) || ( ray.y < .012 ) ) || ( waOpt.x < .5 ) ) {
		return vec4f( 0. );
	}
	var d: f32 = .057 + ( .006 * travel );
	var last: f32 = .005;
	for ( var j: i32 = 0; j < 13; j = j + 1 ) {
		let p: vec3f = origin + ( ray * d );
		var q: vec2f = waProject( p );
		let clipped: bool = min( min( q.x, q.y ), min( 1. - q.x, 1. - q.y ) ) <= .0;
		if ( clipped ) {
			d = waLastVisible( origin, ray, d );
			if ( d <= last ) {
				break;
			}
			q = waProject( origin + ( ray * d ) );
		}
		let z: f32 = waDistance(waDepth, q );
		let gap: f32 = ( travel - ( eyeRay.z * d ) ) - z;
		if ( ( gap > 0. ) && ( z < ( waClip.y * .996 ) ) ) {
			var a: f32 = last;
			var b: f32 = d;
			for ( var k: i32 = 0; k < 4; k = k + 1 ) {
				let mid: f32 = .5 * ( a + b );
				let uv: vec2f = waProject( origin + ( ray * mid ) );
				if ( ( travel - ( eyeRay.z * mid ) ) > waDistance(waDepth, uv ) ) {
					b = mid;
				} else {
					a = mid;
				}
			}
			let uv: vec2f = waProject( origin + ( ray * b ) );
			let depth: f32 = waDistance(waDepth, uv );
			let actual: f32 = ( waEye.y + ( waView( uv ).y * depth ) ) - waterLevel;
			let error: f32 = abs( ( travel - ( eyeRay.z * b ) ) - depth );
			let ok: f32 = ( 1. - smoothstep( .064, .39 + ( .075 * b ), error ) ) * smoothstep( -.004, .027, actual );
			return vec4f( read_waColour(waColour,waColourS, uv, 0. ).rgb, ok * waMargin( uv ) );
		}
		if ( clipped ) {
			break;
		}
		last = d;
		d = ( 1.47 * d ) + .037;
	}
	return vec4f( 0. );
}
fn waFresnel( incident: f32 ) -> f32 {
	let t: f32 = sqrt( 1. - ( ( 1. - ( incident * incident ) ) * .56278136 ) );
	let a: f32 = ( incident - ( 1.333 * t ) ) / ( incident + ( 1.333 * t ) );
	let b: f32 = ( ( 1.333 * incident ) - t ) / ( ( 1.333 * incident ) + t );
	return .5 * ( ( a * a ) + ( b * b ) );
}
// Host-declared sun occluder: a rectangle with centre c and half axes u, v
// (u.w>.5 when active). Fraction of the solar disc hidden along o+s*t for
// lo<t<hi. The finite disc widens the edge with distance; same terms as
// shadeCover in transit.js.
fn waBlock( o: vec3f, s: vec3f, c: vec4f, u: vec4f, v: vec4f, lo: f32, hi: f32, blur: f32 ) -> f32 {
	if ( u.w < .5 ) {
		return 0.;
	}
	let n: vec3f = normalize( cross( u.xyz, v.xyz ) );
	let facing: f32 = dot( s, n );
	if ( abs( facing ) < .000001 ) {
		return 0.;
	}
	let t: f32 = dot( c.xyz - o, n ) / facing;
	if ( ( t <= lo ) || ( t >= hi ) ) {
		return 0.;
	}
	let h: vec3f = ( o + ( s * t ) ) - c.xyz;
	let lu: f32 = length( u.xyz );
	let lv: f32 = length( v.xyz );
	let w: f32 = ( ( ( .0047 * t ) / max( .2, abs( facing ) ) ) + blur ) + .0002;
	return smoothstep( -w, w, lu - ( abs( dot( h, u.xyz ) ) / lu ) ) * smoothstep( -w, w, lv - ( abs( dot( h, v.xyz ) ) / lv ) );
}
fn waSunOpen( o: vec3f, s: vec3f, lo: f32, hi: f32, blur: f32 ) -> f32 {
	let a: f32 = waBlock( o, s, waOccC0, waOccU0, waOccV0, lo, hi, blur );
	let b: f32 = waBlock( o, s, waOccC1, waOccU1, waOccV1, lo, hi, blur );
	return ( 1. - a ) * ( 1. - b );
}
// Remove the blocked direct share from a receiver's opaque radiance.
fn waShaded( c: vec3f, open: f32 ) -> vec3f {
	return c * ( 1. - ( waTransit.x * ( 1. - open ) ) );
}
// Optical diagnostics (confidence, path, receiverId) show dry pixels as a
// dim grey copy of the scene.
fn waDry( c: vec3f, mode: f32 ) -> vec3f {
	if ( mode > 17.5 ) {
		return vec3f( dot( c, vec3f( .3, .59, .11 ) ) * .3 );
	}
	return c;
}
fn waRamp( x: f32 ) -> vec3f {
	let t: f32 = clamp( x, .0, 1. );
	return clamp( vec3f( 1.5 - abs( ( 4. * t ) - 3. ), 1.5 - abs( ( 4. * t ) - 2. ), 1.5 - abs( ( 4. * t ) - 1. ) ), vec3f( .0 ), vec3f( 1. ) );
}
// Intersect each surveyed patch in its own local frame. Taking the nearest
// positive hit avoids sorting or compositing full-screen layers per pond.
fn waBody( eye: vec3f, sight: vec3f, box: vec4f, plane: vec4f, stream: vec4f, id: f32, best: vec4f ) -> vec4f {
	let rel: vec2f = eye.xz - box.xy;
	let drop: f32 = dot( sight.xz, plane.yz ) - sight.y;
	if ( drop <= .00001 ) {
		return best;
	}
	let distanceToPlane: f32 = ( ( ( eye.y - waEye.w ) - plane.x ) - dot( rel, plane.yz ) ) / drop;
	if ( ( distanceToPlane <= 0. ) || ( distanceToPlane >= best.x ) ) {
		return best;
	}
	let r: vec2f = rel + ( sight.xz * distanceToPlane );
	let at: vec2f = vec2f( ( stream.z * r.x ) + ( stream.w * r.y ), ( stream.z * r.y ) - ( stream.w * r.x ) ) * box.zw;
	var radial: f32 = max( abs( at.x ), abs( at.y ) );
	if ( plane.w > .5 ) {
		radial = dot( at, at );
	}
	if ( radial > 1. ) {
		return best;
	}
	return vec4f( distanceToPlane, plane.yz, id );
}
fn waInterface( start: vec3f, sight: vec3f ) -> vec4f {
	var best: vec4f = vec4f( waClip.y + 1., 0., 0., -1. );
	if ( waOptions.x < -.5 ) {
		if ( sight.y < -.00001 ) {
			best = vec4f( ( start.y - waEye.w ) / -sight.y, 0., 0., -1. );
		}
		return best;
	}
	if ( waOptions.x > .5 ) {
		best = waBody( start, sight, waBox0, waPlane0, waCurrent0, 0., best );
	}
	if ( waOptions.x > 1.5 ) {
		best = waBody( start, sight, waBox1, waPlane1, waCurrent1, 1., best );
	}
	if ( waOptions.x > 2.5 ) {
		best = waBody( start, sight, waBox2, waPlane2, waCurrent2, 2., best );
	}
	if ( waOptions.x > 3.5 ) {
		best = waBody( start, sight, waBox3, waPlane3, waCurrent3, 3., best );
	}
	return best;
}
// When the transmitted ray runs out of screen, a reservoir still knows
// its supporting plane. Require agreement with the visible opaque bed.
// The measured colour stays with the host. Extend only the light path.
fn waFloorHit( origin: vec3f, ray: vec3f, base: vec3f, box: vec4f, plane: vec4f, stream: vec4f, depth: f32 ) -> vec4f {
	let floorY: f32 = ( waEye.w + plane.x ) - depth;
	let error: f32 = abs( ( base.y - floorY ) - dot( base.xz - box.xy, plane.yz ) );
	let drop: f32 = dot( ray.xz, plane.yz ) - ray.y;
	if ( ( ( depth <= .0 ) || ( error > .026 ) ) || ( drop < .1 ) ) {
		return vec4f( .0 );
	}
	let span: f32 = ( ( origin.y - floorY ) - dot( origin.xz - box.xy, plane.yz ) ) / drop;
	if ( ( span <= .0 ) || ( span > 7. ) ) {
		return vec4f( .0 );
	}
	let hit: vec3f = origin + ( ray * span );
	let rel: vec2f = hit.xz - box.xy;
	let p: vec2f = vec2f( ( stream.z * rel.x ) + ( stream.w * rel.y ), ( stream.z * rel.y ) - ( stream.w * rel.x ) ) * box.zw;
	var radius: f32 = max( abs( p.x ), abs( p.y ) );
	if ( plane.w > .5 ) {
		radius = dot( p, p );
	}
	return vec4f( hit, ( 1. - smoothstep( .004, .026, error ) ) * ( 1. - smoothstep( .94, 1., radius ) ) );
}
fn waMud( p: vec2f, flow: vec2f, hit: vec4f, lift: vec4f ) -> f32 {
	if ( ( hit.z < .0 ) || ( lift.w <= .0 ) ) {
		return 0.;
	}
	let age: f32 = hit.z;
	let slip: f32 = .142 * ( 1. - exp( -4.6 * age ) );
	let d: vec2f = ( ( p - hit.xy ) - ( flow * ( age * .51 ) ) ) - ( slip * lift.xy );
	let r: f32 = ( .62 * lift.z ) + ( .168 * sqrt( age ) );
	let stretch: f32 = 1. + ( .8 * min( 1., length( lift.xy ) ) );
	let along: f32 = dot( d, lift.xy ) / max( .0001, length( lift.xy ) );
	let d2: f32 = dot( d, d ) + ( ( along * along ) * ( ( 1. / ( stretch * stretch ) ) - 1. ) );
	return ( ( ( hit.w * lift.w ) * exp( ( -d2 / ( r * r ) ) - ( .87 * age ) ) ) * smoothstep( .0, .11, age ) ) * ( 1. - smoothstep( 2.2, 3.1, age ) );
}
fn waBedDust( p: vec2f, flow: vec2f ) -> f32 {
	let dust: f32 = ( waMud( p, flow, waHitA, waLift0 ) + waMud( p, flow, waHitB, waLift1 ) ) + waMud( p, flow, waHitC, waLift2 );
	return ( ( dust + waMud( p, flow, waHitD, waLift3 ) ) + waMud( p, flow, waHitE, waLift4 ) ) + waMud( p, flow, waHitF, waLift5 );
}
// A near-bed lens through suspended grains. Projection is clipped at
// the solid hit. The coarser Eulerian field carries the dispersed tail.
fn waCloud(waField:texture_2d<f32>,waFieldS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler, eye: vec3f, ray: vec3f, path: f32, hit: vec4f, lift: vec4f, bed: f32 ) -> f32 {
	if ( ( ( hit.z < .0 ) || ( lift.w <= .0 ) ) || ( bed >= waMedium.x ) ) {
		return .0;
	}
	let age: f32 = hit.z;
	let rise: f32 = ( ( .031 + ( .15 * hit.w ) ) * ( 1. - exp( -5.3 * age ) ) ) * exp( -.51 * age );
	let flow: vec2f = waSite(waField,waFieldS, hit.xy ).xy;
	let mid: vec2f = ( hit.xy + ( flow * ( age * .51 ) ) ) + ( lift.xy * ( .142 * ( 1. - exp( -4.6 * age ) ) ) );
	let centre: vec3f = vec3f( mid.x, bed + ( .71 * rise ), mid.y );
	let w: f32 = ( .62 * lift.z ) + ( .168 * sqrt( age ) );
	let unit: vec3f = vec3f( w, max( .022, rise * 1.14 ), w );
	let v: vec3f = ray / unit;
	let t: f32 = clamp( dot( ( centre - eye ) / unit, v ) / dot( v, v ), .0, path );
	let p: vec3f = eye + ( ray * t );
	let d: f32 = ( p.y - centre.y ) / unit.y;
	let detail: f32 = read_waNoise(waNoise,waNoiseS, ( vec2f( p.x + ( .51 * p.z ), p.y + ( .36 * p.z ) ) * 2.1 ) - ( vec2f( .0, .13 ) * age ), .72 ).a;
	return ( ( waMud( p.xz, flow, hit, lift ) * exp( -d * d ) ) * ( .64 + detail ) ) * smoothstep( .0, .026, path );
}
fn wcFoot( d: vec2f, body: vec4f ) -> f32 {
	let r: f32 = length( d ) / max( .001, body.z );
	return body.w * ( 1. - smoothstep( .42, 1.18, r ) );
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
fn wcSource( at: vec2f, departure: vec2f, body: vec4f, pace: vec4f, last: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let now: f32 = wcFoot( at - body.xy, body );
	let then: f32 = wcFoot( departure - last.xy, vec4f( body.xyz, last.z ) );
	return now - then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
fn wcAround( at: vec2f, body: vec4f, pace: vec4f ) -> vec2f {
	if ( pace.w <= .0 ) {
		return vec2f( .0 );
	}
	let d: vec2f = at - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let radius: f32 = max( .001, body.z );
	let n: vec2f = d / r;
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / max( r, radius );
	let outside: vec2f = ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) );
	let inside: f32 = 1. - smoothstep( .82 * radius, 1.02 * radius, r );
	let blockage: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	return ( mix( outside, pace.xy, inside ) * blockage ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
fn wcHead( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let d: vec2f = at - body.xy;
	let radius: f32 = max( .001, body.z );
	let r: f32 = max( length( d ), radius );
	let n: vec2f = d / max( length( d ), .0001 );
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / r;
	let local: vec2f = stream + ( ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) ) );
	let speed2: f32 = dot( stream, stream );
	let ideal: f32 = speed2 - dot( local, local );
	let lee: f32 = smoothstep( .1, .7, dot( n, stream ) / max( .001, sqrt( speed2 ) ) );
	let base: f32 = ( ( -.3 * speed2 ) * s ) * s;
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	// Under the hull the angular pattern fades as r², so its Laplacian
	// stays bounded instead of growing as 1/r² towards the centre.
	let inner: f32 = min( 1., dot( d, d ) / ( radius * radius ) );
	return ( ( ( mix( ideal, min( ideal, base ), lee ) * .051 ) * immersion ) * inner ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
fn wcInside( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	return ( 1. - smoothstep( .78 * body.z, 1.04 * body.z, length( at - body.xy ) ) ) * pace.w;
}
// Steady head of the flow past every hull, metres. Same terms as the CPU.
fn wcRest( p: vec2f ) -> f32 {
	return ( ( wcHead( p, waBody0, waMove0 ) + wcHead( p, waBody1, waMove1 ) ) + wcHead( p, waBody2, waMove2 ) ) + wcHead( p, waBody3, waMove3 );
}
// Can a refracted ray leaving p reach an immersed hull before it passes
// beneath its draught? Miss distance of the hull axis from the horizontal
// track of the ray, with a margin for a bulging or leaning hull.
fn wcReach( p: vec2f, ray: vec3f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let run: f32 = length( ray.xz );
	let track: vec2f = ray.xz / max( .0001, run );
	let span: f32 = ( body.w * run ) / max( .05, -ray.y );
	let d: vec2f = body.xy - p;
	let along: f32 = clamp( dot( d, track ), .0, span );
	let miss: f32 = length( d - ( track * along ) );
	return 1. - smoothstep( body.z + .02, ( ( 1.5 * body.z ) + .06 ) + ( .12 * body.w ), miss );
}
fn wcCover( p: vec2f, ray: vec3f ) -> f32 {
	return max( max( wcReach( p, ray, waBody0, waMove0 ), wcReach( p, ray, waBody1, waMove1 ) ), max( wcReach( p, ray, waBody2, waMove2 ), wcReach( p, ray, waBody3, waMove3 ) ) );
}
// Capillary slope, newly entrained air and contact occlusion. Foam
// forms on the shoulders where the incident flow separates. Detached
// parcels continue in the advected contact field after the hull passes.
fn waHull( p: vec2f, body: vec4f, pace: vec4f, width: f32 ) -> vec4f {
	let d: vec2f = p - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let gap: f32 = r - body.z;
	if ( ( gap > .2 ) || ( gap < -.012 ) ) {
		return vec4f( .0 );
	}
	let n: vec2f = d / r;
	let speed: f32 = length( pace.xy );
	let facing: f32 = dot( n, pace.xy ) / max( .001, speed );
	let immersion: f32 = clamp( body.w / ( .3 * body.z ), .0, 1. ) * pace.w;
	let climb: f32 = exp( ( -gap * gap ) * 16000. ) * .42;
	let lead: f32 = smoothstep( .05, .38, speed ) * ( .18 + ( .82 * smoothstep( -.35, .85, facing ) ) );
	let phase: f32 = ( gap * ( 330. + ( 120. * ( 1. - ( facing * facing ) ) ) ) ) + ( facing * 1.3 );
	var ripple: f32 = ( ( ( sin( phase ) * exp( -gap * 21. ) ) * smoothstep( .0, .012, gap ) ) * lead ) * .2;
	ripple *= 1. - smoothstep( .005, .024, width );
	let band: f32 = clamp( .19 * body.z, .006, .029 );
	let seal: f32 = exp( -abs( gap ) / ( ( .57 * band ) + ( width * .62 ) ) );
	let flanks: f32 = 1. - ( facing * facing );
	let shear: f32 = smoothstep( .094, .61, speed ) * ( ( .23 + ( .35 * max( .0, facing ) ) ) + ( .62 * flanks ) );
	let air: f32 = shear + ( .76 * smoothstep( .05, .46, abs( pace.z ) ) );
	let apron: f32 = ( gap - ( .38 * band ) ) / ( ( band + width ) + ( ( .55 * band ) * flanks ) );
	let stock: f32 = ( air * exp( -apron * apron ) ) * ( 1. - smoothstep( .007, .041, width ) );
	return vec4f( -n * ( climb - ripple ), stock, seal ) * immersion;
}
// Deep-water ship waves behind a hull, metres. Transverse crests with
// k = g/U², curved by stationary phase, inside the 19.5° Kelvin wedge and
// damped with distance. The 3.4 cm shallow-water grid cannot carry them.
fn wcKelvin( p: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	let speed: f32 = length( pace.xy );
	if ( ( pace.w <= .0 ) || ( speed < .1 ) ) {
		return .0;
	}
	let s: vec2f = -pace.xy / speed;
	let d: vec2f = p - body.xy;
	let along: f32 = dot( d, s );
	let side: f32 = dot( d, vec2f( -s.y, s.x ) );
	let radius: f32 = body.z;
	if ( ( along < ( .3 * radius ) ) || ( along > 1.2 ) ) {
		return .0;
	}
	let k: f32 = 9.81 / ( speed * speed );
	let ratio: f32 = abs( side ) / along;
	let wedge: f32 = 1. - smoothstep( .27, .37, ratio );
	let transverse: f32 = sin( k * ( along + ( ( ( .5 * side ) * side ) / along ) ) );
	let divergent: f32 = sin( ( k * 1.9 ) * ( abs( side ) - ( .16 * along ) ) ) * smoothstep( .12, .33, ratio );
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	let amplitude: f32 = ( ( .07 * body.w ) * min( 1., ( speed * speed ) / .16 ) ) * immersion;
	let decay: f32 = exp( -along / ( .18 + ( .5 * speed ) ) ) * smoothstep( .3 * radius, 1.4 * radius, along );
	return ( ( ( ( transverse * .7 ) + ( divergent * .55 ) ) * wedge ) * decay ) * amplitude;
}
fn waHullResponse( p: vec2f, width: f32 ) -> vec4f {
	var result: vec4f = vec4f( .0 );
	for ( var i: i32 = 0; i < i32( waTouch.x ); i = i + 1 ) {
		var body: vec4f = waBody0;
		var pace: vec4f = waMove0;
		if ( i == 1 ) {
			body = waBody1;
			pace = waMove1;
		}
		if ( i == 2 ) {
			body = waBody2;
			pace = waMove2;
		}
		if ( i == 3 ) {
			body = waBody3;
			pace = waMove3;
		}
		if ( pace.w <= .0 ) {
			continue;
		}
		let d: vec2f = p - body.xy;
		let r: f32 = length( d );
		var local: vec4f = vec4f( .0 );
		if ( ( width < .05 ) && ( r < ( body.z + .20 ) ) ) {
			local = waHull( p, body, pace, width );
		}
		if ( r < ( ( 5. * body.z ) + .008 ) ) {
			let e: vec2f = vec2f( .008, .0 );
			let head: vec2f = vec2f( wcHead( p + e, body, pace ) - wcHead( p - e, body, pace ), wcHead( p + e.yx, body, pace ) - wcHead( p - e.yx, body, pace ) );
			local += vec4f( head / .016, .0, .0 );
		}
		// Outside the wedge all four derivative taps are zero. Test the
		// support including the stencil radius before tracing either crest.
		let speed: f32 = length( pace.xy );
		if ( ( ( width < .03 ) && ( speed >= .1 ) ) && ( r < 1.29 ) ) {
			let s: vec2f = -pace.xy / speed;
			let along: f32 = dot( d, s );
			let side: f32 = abs( dot( d, vec2f( -s.y, s.x ) ) );
			if ( ( ( along > ( ( .3 * body.z ) - .004 ) ) && ( along < 1.204 ) ) && ( side < ( ( .37 * along ) + .006 ) ) ) {
				let e: vec2f = vec2f( .004, .0 );
				let wave: vec2f = vec2f( wcKelvin( p + e, body, pace ) - wcKelvin( p - e, body, pace ), wcKelvin( p + e.yx, body, pace ) - wcKelvin( p - e.yx, body, pace ) );
				let wavelength: f32 = ( .64049 * speed ) * speed;
				let filterWeight: f32 = 1. - smoothstep( .12, .42, width / wavelength );
				local += vec4f( wave * ( ( ( 1. - smoothstep( .008, .03, width ) ) * filterWeight ) / .008 ), .0, .0 );
			}
		}
		result = vec4f( result.xy + local.xy, max( result.zw, local.zw ) );
	}
	return result;
}
fn waBedUV( p: vec2f ) -> vec2f {
	let q: vec2f = ( p - waSurvey.xy ) * waSurvey.zw;
	return vec2f( q.x, 1. - q.y );
}
// Depth loads are unfiltered on both backends. Interpolate the height
// inside a continuous patch, while preserving discontinuities at rocks.
fn waBedDepthAt(waBedDepth:texture_depth_2d, uv: vec2f ) -> f32 {
	let grid: vec2f = ( uv * waBedTexel.zw ) - vec2f( .5 );
	let base: vec2f = ( floor( grid ) + vec2f( .5 ) ) * waBedTexel.xy;
	let f: vec2f = fract( grid );
	let a: f32 = read_waBedDepth(waBedDepth, base );
	let b: f32 = read_waBedDepth(waBedDepth, base + vec2f( waBedTexel.x, .0 ) );
	let c: f32 = read_waBedDepth(waBedDepth, base + vec2f( .0, waBedTexel.y ) );
	let d: f32 = read_waBedDepth(waBedDepth, base + waBedTexel.xy );
	let range: f32 = max( max( a, b ), max( c, d ) ) - min( min( a, b ), min( c, d ) );
	let side: vec2f = step( vec2f( .5 ), f );
	let centre: f32 = mix( mix( a, b, side.x ), mix( c, d, side.x ), side.y );
	let filtered: f32 = mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
	return mix( filtered, centre, smoothstep( .03, .085, range * waVolume.x ) );
}
// Solve for the height of the actual topmost submerged receiver. Distinct
// camera and survey projections keep offscreen rays in the same world.
fn waBedHit(waBedDepth:texture_depth_2d, at: vec3f, ray: vec3f, initial: f32 ) -> vec4f {
	if ( ( waVolume.x <= 0. ) || ( ray.y >= -.025 ) ) {
		return vec4f( 0. );
	}
	var travel: f32 = initial;
	var hit: vec3f = at + ( ray * travel );
	var trust: f32 = 0.;
	for ( var i: i32 = 0; i < 3; i = i + 1 ) {
		let uv: vec2f = waBedUV( hit.xz );
		var d: f32 = waBedDepthAt(waBedDepth, uv );
		if ( waOpt.w > .5 ) {
			d = 1. - d;
		}
		if ( d > .9999 ) {
			return vec4f( 0. );
		}
		let y: f32 = waVolume.y - ( d * waVolume.x );
		let error: f32 = abs( y - hit.y );
		trust = ( waMargin( uv ) * ( 1. - smoothstep( .032, .21, error ) ) ) * smoothstep( .001, .024, at.y - y );
		travel = ( at.y - y ) / -ray.y;
		hit = at + ( ray * travel );
	}
	return vec4f( hit, trust * waMargin( waBedUV( hit.xz ) ) );
}
// In a plunge pool the straight view often sees the side of a boulder
// while the transmitted ray misses it completely. Start from the water,
// never from that silhouette. Refine the first crossing of the bed.
fn waPoolHit(waBedDepth:texture_depth_2d, at: vec3f, ray: vec3f ) -> vec4f {
	if ( ray.y >= -.025 ) {
		return vec4f( .0 );
	}
	var lo: f32 = .0;
	let limit: f32 = min( 3.2, ( waVolume.x + max( .0, at.y - waVolume.y ) ) / -ray.y );
	for ( var i: i32 = 1; i <= 10; i = i + 1 ) {
		let fi: f32 = f32( i ) * .1;
		var hi: f32 = ( limit * fi ) * fi;
		let p: vec3f = at + ( ray * hi );
		let uv: vec2f = waBedUV( p.xz );
		if ( waMargin( uv ) <= .0 ) {
			return vec4f( .0 );
		}
		var d: f32 = read_waBedDepth(waBedDepth, uv );
		if ( waOpt.w > .5 ) {
			d = 1. - d;
		}
		let h: f32 = waVolume.y - ( d * waVolume.x );
		if ( ( d < .9999 ) && ( p.y <= h ) ) {
			for ( var k: i32 = 0; k < 6; k = k + 1 ) {
				let mid: f32 = ( lo + hi ) * .5;
				let q: vec3f = at + ( ray * mid );
				var depth: f32 = waBedDepthAt(waBedDepth, waBedUV( q.xz ) );
				if ( waOpt.w > .5 ) {
					depth = 1. - depth;
				}
				if ( q.y <= ( waVolume.y - ( depth * waVolume.x ) ) ) {
					hi = mid;
				} else {
					lo = mid;
				}
			}
			let hit: vec3f = at + ( ray * hi );
			return vec4f( hit, waMargin( waBedUV( hit.xz ) ) * smoothstep( .0, .017, hi ) );
		}
		lo = hi;
	}
	return vec4f( .0 );
}
// Refracted or reflected receiver on the opaque layer. March the metric ray
// from a surface point with quadratic spacing, refine the first crossing of
// the depth layer on its local tangent (secant) and keep it only where the
// sign below the level, the clip range, the foreground, the thickness of the
// overshoot and the depth residual agree. gap is the eye depth of the
// surface point minus the opaque depth behind it (negative in front).
// Returns receiver UV, its eye distance and the confidence.
fn waRefract(waDepth:texture_depth_2d, at: vec3f, ray: vec3f, level: f32, path: f32, gap: f32 ) -> vec4f {
	if ( gap >= .0 ) {
		return vec4f( .0 );
	}
	let back: vec3f = waFrame[2];
	var lastS: f32 = .0;
	var lastGap: f32 = gap;
	let reach: f32 = clamp( 2.8 * path, .05, 4. );
	for ( var i: i32 = 0; i < 6; i = i + 1 ) {
		let f: f32 = ( f32( i ) + 1. ) * .16666667;
		var s: f32 = ( reach * f ) * f;
		var x: vec3f = at + ( ray * s );
		var q: vec2f = waProject( x );
		let clipped: bool = min( min( q.x, q.y ), min( 1. - q.x, 1. - q.y ) ) <= .0;
		if ( clipped ) {
			s = waLastVisible( at, ray, s );
			if ( s <= lastS ) {
				return vec4f( .0 );
			}
			x = at + ( ray * s );
			q = waProject( x );
		}
		let sceneZ: f32 = waDistance(waDepth, ( floor( q / waClip.zw ) + vec2f( .5 ) ) * waClip.zw );
		let now: f32 = -dot( x - waEye.xyz, back ) - sceneZ;
		if ( now > .0 ) {
			// A ray almost parallel to the layer cannot locate its crossing.
			if ( ( ( now - lastGap ) / max( .00001, s - lastS ) ) < .03 ) {
				return vec4f( .0 );
			}
			let overshoot: f32 = now;
			var a: f32 = lastS;
			var ga: f32 = lastGap;
			var b: f32 = s;
			var gb: f32 = now;
			var hitS: f32 = s;
			var hq: vec2f = q;
			var hz: f32 = sceneZ;
			var residual: f32 = now;
			var kept: f32 = .0;
			// Regula falsi on the bracket: each step reuses the local tangent.
			// The Illinois weight stops one end from stalling on a curved layer;
			// the best evaluated point is kept.
			for ( var k: i32 = 0; k < 5; k = k + 1 ) {
				let trial: f32 = ( ( a * gb ) - ( b * ga ) ) / max( .00001, gb - ga );
				let y: vec3f = at + ( ray * trial );
				let tq: vec2f = waProject( y );
				let tz: f32 = waDistance(waDepth, ( floor( tq / waClip.zw ) + vec2f( .5 ) ) * waClip.zw );
				let g: f32 = -dot( y - waEye.xyz, back ) - tz;
				if ( abs( g ) < residual ) {
					residual = abs( g );
					hitS = trial;
					hq = tq;
					hz = tz;
				}
				if ( g < .0 ) {
					a = trial;
					ga = g;
					if ( kept < .0 ) {
						gb *= .5;
					}
					kept = -1.;
				} else {
					b = trial;
					gb = g;
					if ( kept > .0 ) {
						ga *= .5;
					}
					kept = 1.;
				}
			}
			let receiver: vec3f = waEye.xyz + ( waView( ( floor( hq / waClip.zw ) + vec2f( .5 ) ) * waClip.zw ) * hz );
			// Depth texels are point samples: allow their own footprint.
			let tolerance: f32 = ( .012 + ( .035 * hitS ) ) + ( ( ( 2. * hz ) * waClip.w ) / max( .05, waLens.y ) );
			var trust: f32 = ( waMargin( hq ) * smoothstep( .0, .015, level - receiver.y ) ) * ( 1. - step( waClip.y * .995, hz ) );
			trust *= 1. - smoothstep( tolerance, 3. * tolerance, residual );
			// Overshooting far behind the layer means a thin foreground occluder.
			trust *= 1. - ( smoothstep( .12 + ( .4 * s ), .3 + ( .8 * s ), overshoot ) * smoothstep( .5 * tolerance, 2. * tolerance, residual ) );
			return vec4f( hq, hz, trust );
		}
		if ( clipped ) {
			return vec4f( .0 );
		}
		lastS = s;
		lastGap = now;
	}
	return vec4f( .0 );
}
fn waTraces(waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f, width: f32 ) -> vec2f {
	if ( ( waDrift.x <= .0 ) || ( width > .15 ) ) {
		return vec2f( .0 );
	}
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let level: f32 = max( .0, log2( max( .001, ( width * waDrift.x ) * .91 ) ) );
	return read_waSheet(waSheet,waSheetS, q, level ).rg * waMargin( q );
}
fn waContactSlope(waField:texture_2d<f32>,waFieldS:sampler, p: vec2f, bank: vec4f, width: f32, field: vec4f, traces: vec2f ) -> vec2f {
	let d: f32 = bank.x;
	if ( ( ( waPort.w <= .0 ) || ( d < -.095 ) ) || ( width > .18 ) ) {
		return vec2f( .0 );
	}
	let t: f32 = waClock.x;
	let normal: vec2f = bank.yz;
	let a: f32 = ( ( ( 3.51858377 * t ) + ( 7.82 * d ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 );
	let b: f32 = ( ( ( 4.71238898 * t ) + ( 11.7 * d ) ) - ( p.x * 2.15 ) ) + ( p.y * 1.61 );
	var ripple: vec2f = ( .66 * cos( a ) ) * ( ( normal * 7.82 ) + vec2f( 1.76, -.57 ) );
	ripple += ( .34 * cos( b ) ) * ( ( normal * 11.7 ) + vec2f( -2.15, 1.61 ) );
	ripple *= ( .005 + ( .019 * waMotion.z ) ) * ( 1. - smoothstep( .064, .51, d ) );
	let lip: f32 = ( .137 * exp( -abs( d ) / .021 ) ) * ( 1. - smoothstep( .006, .048, width ) );
	let force: f32 = smoothstep( .05, .81, length( field.xy ) );
	let bow: f32 = ( sin( ( 37. * d ) + ( .72 * sin( a ) ) ) * exp( -abs( d ) * 13. ) ) * ( ( .041 * bank.a ) + ( .027 * force ) );
	var edge: vec2f = ( ripple * .71 ) - ( normal * ( lip + bow ) );
	let roll: f32 = waDrift.w * smoothstep( .0, .48, field.z );
	if ( ( ( waDrift.z > .5 ) && ( ( d < .62 ) || ( roll > .001 ) ) ) && ( width < .087 ) ) {
		let h: vec2f = vec2f( .036, .0 );
		let east: vec2f = waSite(waField,waFieldS, p + h ).xy;
		let west: vec2f = waSite(waField,waFieldS, p - h ).xy;
		let south: vec2f = waSite(waField,waFieldS, p + h.yx ).xy;
		let north: vec2f = waSite(waField,waFieldS, p - h.yx ).xy;
		let gradient: vec2f = vec2f( waHead( east ) - waHead( west ), waHead( south ) - waHead( north ) ) / .072;
		let curl: f32 = ( ( ( east.y - west.y ) - south.x ) + north.x ) / .072;
		let radial: vec2f = vec2f( field.y, -field.x );
		let swirl: vec2f = radial * ( .083 * clamp( curl * .24, -1., 1. ) );
		let extent: f32 = max( roll, 1. - smoothstep( .19, .62, d ) );
		edge += ( ( ( gradient * .89 ) + ( swirl * ( 1. + ( .45 * roll ) ) ) ) * extent ) * ( 1. - smoothstep( .023, .087, width ) );
	}
	// A low, broad shoulder in the reflection follows the same passing
	// streak as the air cells. Leave the open-water spectrum untouched.
	if ( ( waDrift.x > .0 ) && ( traces.y > .001 ) ) {
		let side: vec2f = vec2f( -field.y, field.x ) / max( .1, length( field.xy ) );
		edge += ( ( side * .018 ) * traces.y ) * sin( ( ( p.x * 13.7 ) + ( p.y * 17.3 ) ) + ( t * 1.32 ) );
	}
	return ( waPort.w * edge ) * ( 1. - smoothstep( .027, .16, width ) );
}
// Follow a local arc over a short interval, then blend two staggered
// origins. This moves the fine pores with the long-lived pathline, even
// while it rounds a stone. Only the larger structures use a global atlas.
fn waCellOrigin(waField:texture_2d<f32>,waFieldS:sampler, p: vec2f, velocity: vec2f, dt: f32, drift: f32 ) -> vec2f {
	var travel: vec2f = velocity;
	if ( drift > .5 ) {
		travel = mix( velocity, waSite(waField,waFieldS, p - ( velocity * ( .5 * dt ) ) ).xy, .91 );
	}
	return p - ( travel * dt );
}
fn waShoreFoam(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler, p: vec2f, field: vec4f, history: vec4f, bank: vec4f, traces: vec2f, width: f32, lod: f32 ) -> vec3f {
	if ( ( ( waPort.z <= 0. ) || ( width > .16 ) ) || ( bank.x < -.19 ) ) {
		return vec3f( .0 );
	}
	let d: f32 = bank.x;
	if ( ( d > .34 ) && ( ( traces.y + traces.x ) < .004 ) ) {
		return vec3f( .0 );
	}
	let drift: f32 = step( .5, waDrift.x );
	let speed: f32 = length( field.xy );
	let force: f32 = smoothstep( .04, .77, speed );
	let t: f32 = waClock.x;
	let normal: vec2f = bank.yz;
	let tangent: vec2f = vec2f( normal.y, -normal.x );
	let wash: f32 = waWash(waBank,waBankS,waSheet,waSheetS, p, d );
	let surge: f32 = .5 + ( .5 * sin( ( ( ( 3.51858377 * t ) + ( 7.82 * d ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 ) ) );
	let shelter: f32 = read_waNoise(waNoise,waNoiseS, ( p * .21 ) + ( normal * .037 ), .0 ).a;
	var stream: vec2f = field.xy;
	if ( drift < .5 ) {
		stream = ( .58 * ( field.xy - ( ( normal * dot( normal, field.xy ) ) * .79 ) ) ) + ( .017 * tangent );
	}
	let a: f32 = fract( t * 1.12 );
	let b: f32 = fract( a + .5 );
	let ease: f32 = abs( ( 2. * a ) - 1. );
	let blend: f32 = ( ease * ease ) * ( 3. - ( 2. * ease ) );
	let offset: vec2f = ( normal * ( wash * .73 ) ) + ( tangent * ( .009 * sin( ( ( 2.513274 * t ) + ( p.x * 2.7 ) ) - ( p.y * 3.1 ) ) ) );
	let contact: f32 = 1. - smoothstep( .0, .143, abs( d ) );
	let anchor: vec2f = p - ( ( offset * contact ) * ( 1. - ( .77 * drift ) ) );
	let first: vec2f = waCellOrigin(waField,waFieldS, anchor, stream, ( a - .5 ) * .892857, drift );
	let second: vec2f = waCellOrigin(waField,waFieldS, anchor, stream, ( b - .5 ) * .892857, drift );
	let fineLod: f32 = max( .0, log2( max( .001, width * 1210. ) ) );
	let islands: f32 = read_waNoise(waNoise,waNoiseS, ( p * .44 ) + ( offset * .53 ), lod ).a;
	let primary: vec2f = vec2f( read_waNoise(waNoise,waNoiseS, first * 1.31, lod ).a, read_waNoise(waNoise,waNoiseS, first * 4.83, fineLod + .58 ).a );
	let secondary: vec2f = vec2f( read_waNoise(waNoise,waNoiseS, second * 1.31, lod ).a, read_waNoise(waNoise,waNoiseS, second * 4.83, fineLod + .58 ).a );
	let pattern: vec2f = mix( primary, secondary, blend );
	let clump: f32 = pattern.x;
	let grain: f32 = pattern.y;
	// A broken film clings to the contour, with a much wider apron on
	// the shoulders and intermittent swash in quiet coves.
	let wet: f32 = ( ( d + ( wash * 1.16 ) ) + ( .034 * ( clump - .5 ) ) ) + ( .015 * ( grain - .5 ) );
	let pocket: f32 = smoothstep( .34, .69, mix( shelter, islands, .57 ) + ( .076 * bank.w ) );
	let impact: f32 = clamp( ( ( bank.w * .91 ) + ( force * .33 ) ) + ( ( drift * field.z ) * .38 ), .0, 1. );
	let energy: f32 = ( ( .22 + ( .41 * waMotion.z ) ) + ( .45 * impact ) ) + ( .27 * surge );
	var reach: f32 = ( .005 + ( ( ( .021 + ( .038 * energy ) ) + ( .036 * impact ) ) * pocket ) ) + ( .028 * history.z );
	reach *= mix( .82, 1., smoothstep( .07, .46, impact ) );
	let swash: f32 = 1. - smoothstep( .001, reach + .009, abs( wet - .009 ) );
	let rim: f32 = 1. - smoothstep( .0, .0045 + ( width * .47 ), abs( ( wet - .009 ) - ( .68 * reach ) ) );
	let neck: f32 = 1. - smoothstep( .001, .012 + ( width * .37 ), abs( wet - .004 ) );
	var stock: f32 = ( ( swash * ( ( .012 + ( .32 * pocket ) ) + ( .28 * energy ) ) ) + ( ( rim * .20 ) * energy ) ) + ( neck * .15 );
	stock += contact * ( ( .17 * history.z ) + ( .105 * impact ) );
	stock *= .63 + ( .37 * smoothstep( .27, .69, ( ( .46 * islands ) + ( .54 * clump ) ) + ( .13 * impact ) ) );
	let knots: f32 = ( ( ( clump - .5 ) * .56 ) + ( ( grain - .5 ) * .54 ) ) + ( ( islands - .5 ) * .36 );
	let deposit: f32 = smoothstep( .125, .74, stock + knots ) * smoothstep( .015, .22, stock );
	// Preserve the small separated islands after leaving the bank. The
	// second channel records the softer envelope around the tracked air.
	let veil: f32 = traces.y;
	let loose: f32 = waDrift.w * smoothstep( .08, .38, d );
	let cluster: f32 = clamp( ( ( .74 + ( .11 * loose ) ) * traces.x ) + ( ( .26 + ( .085 * loose ) ) * veil ), .0, 1. );
	let scatter: f32 = smoothstep( .008, .22, cluster );
	var moving: f32 = clamp( ( cluster * ( .58 + ( .97 * grain ) ) ) + ( scatter * ( ( .42 * ( grain - .5 ) ) + ( .28 * ( clump - .5 ) ) ) ), .0, 1. );
	let turning: f32 = smoothstep( .026, .37, field.z );
	moving *= 1. - ( ( loose * ( 1. - turning ) ) * ( .12 + ( .32 * ( 1. - smoothstep( .32, .68, clump ) ) ) ) );
	var cover: f32 = deposit + ( ( 1. - deposit ) * moving );
	if ( cover < .001 ) {
		return vec3f( .0 );
	}
	// Resolve bubble walls only where their projected size is legible.
	// Stretch small gaps along the film. Advect each offset with its own
	// parcel before blending, so there is no seam when a phase restarts.
	let cellScale: f32 = 5.84 + ( waDrift.w * 5.61 );
	let cellLod: f32 = fineLod + ( waDrift.w * .91 );
	let warp: vec2f = vec2f( .198, .088 ) * waDrift.w;
	let firstCell: vec2f = ( first * cellScale ) + ( ( primary - vec2f( .5 ) ) * warp );
	let secondCell: vec2f = ( second * cellScale ) + ( ( secondary - vec2f( .5 ) ) * warp );
	let cells: vec4f = mix( read_waBubbles(waBubbles,waBubblesS, firstCell, cellLod ), read_waBubbles(waBubbles,waBubblesS, secondCell, cellLod ), blend );
	let pores: f32 = ( ( ( .89 - ( 1.08 * cells.x ) ) + ( .60 * cells.y ) ) + ( .21 * ( cells.z - .5 ) ) ) + ( .31 * ( cells.w - .5 ) );
	let dust: f32 = smoothstep( .22, .72, ( grain + ( .46 * ( cells.z - .5 ) ) ) + ( .25 * ( cells.w - .5 ) ) );
	var lace: f32 = clamp( pores * ( ( .54 + ( .62 * dust ) ) + ( .19 * grain ) ), .0, 1. );
	// Fibres tear in patches as the roll unwinds. Retain the filtered
	// base film inside individual gaps, even as the edges disintegrate.
	let threads: f32 = smoothstep( .22, .74, ( .62 * grain ) + ( .38 * clump ) );
	lace = mix( lace, ( lace * ( .64 + ( .24 * threads ) ) ) + ( .12 * threads ), waDrift.w );
	cover *= 1. - ( ( waDrift.w * ( 1. - threads ) ) * ( .18 + ( .29 * loose ) ) );
	let airy: f32 = cover * ( .45 + ( .70 * lace ) );
	let broken: f32 = mix( cover * lace, airy, .35 * smoothstep( .23, .82, cover ) );
	let mask: f32 = clamp( broken * waPort.z, .0, .98 ) * ( 1. - smoothstep( .032, .15, width ) );
	return vec3f( mask, lace, clamp( ( .59 * stock ) + ( .48 * veil ), .0, 1. ) );
}
fn waWetMask(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec3f, bank: vec4f, grain: f32 ) -> f32 {
	// The newly exposed strip stays wet through the retreat of the wash.
	let rise: f32 = waWash(waBank,waBankS,waSheet,waSheetS, p.xz, bank.x );
	let phase: f32 = ( ( ( 3.51858377 * waClock.x ) + ( 7.82 * bank.x ) ) + ( p.x * 1.76 ) ) - ( p.z * .57 );
	let pulse: f32 = ( ( ( 4.71238898 * waClock.x ) + ( 11.7 * bank.x ) ) - ( p.x * 2.15 ) ) + ( p.z * 1.61 );
	let height: f32 = ( .005 + ( .019 * waMotion.z ) ) * waPort.w;
	let lag: f32 = ( ( .66 * sin( phase - .91 ) ) + ( .34 * sin( pulse - 1.22 ) ) ) * height;
	let earlier: f32 = ( ( .66 * sin( phase - 1.83 ) ) + ( .34 * sin( pulse - 2.45 ) ) ) * height;
	let held: f32 = max( rise, max( lag - .0019, earlier - .0047 ) );
	let stop: f32 = ( .025 + ( .061 * grain ) ) + ( .039 * bank.a );
	return ( 1. - smoothstep( .003, stop + .029, ( p.y - waEye.w ) - held ) ) * ( 1. - smoothstep( .15, .43, abs( bank.x ) ) );
}
// Shore memory (shore-memory.js): seconds since the last wetting in 16
// height bins, the highest run-up and up to four retained hollows.
fn waShoreAge( i: f32 ) -> f32 {
	var q: vec4f = waShore0;
	if ( i > 3.5 ) {
		q = waShore1;
	}
	if ( i > 7.5 ) {
		q = waShore2;
	}
	if ( i > 11.5 ) {
		q = waShore3;
	}
	let j: f32 = i - ( 4. * floor( ( i * .25 ) + .01 ) );
	var a: f32 = q.x;
	if ( j > .5 ) {
		a = q.y;
	}
	if ( j > 1.5 ) {
		a = q.z;
	}
	if ( j > 2.5 ) {
		a = q.w;
	}
	return a;
}
// x: film fraction with the CPU life time, y: freshness of the film.
fn waMemoryFilm( p: vec3f, grain: f32, speck: f32 ) -> vec2f {
	if ( ( waShoreState.x < .5 ) || ( p.y > ( waShoreRange.z + .006 ) ) ) {
		return vec2f( .0 );
	}
	let u: f32 = clamp( ( p.y - waShoreRange.x ) * waShoreRange.y, .0, 15. );
	let b: f32 = min( 14., floor( u ) );
	let age: f32 = mix( waShoreAge( b ), waShoreAge( b + 1. ), u - b );
	let porosity: f32 = ( .55 + ( .55 * speck ) ) + ( .35 * grain );
	let life: f32 = ( waShoreRange.w * porosity ) * ( 1. + ( 2.5 * exp( -max( .0, p.y - waEye.w ) / waShoreState.y ) ) );
	let cap: f32 = 1. - smoothstep( waShoreRange.z - .004, waShoreRange.z + .006, p.y );
	return vec2f( exp( -age / life ) * cap, exp( -age / .8 ) * cap );
}
fn waRim( p: vec3f, shape: vec4f, water: vec4f ) -> f32 {
	if ( water.z < .5 ) {
		return .0;
	}
	let e: vec2f = ( p.xz - shape.xy ) * shape.zw;
	let inside: f32 = 1. - smoothstep( .82, 1.07, max( abs( e.x ), abs( e.y ) ) );
	return inside * ( 1. - smoothstep( water.x + .002, water.x + .016, p.y ) );
}
fn waHollowRim( p: vec3f ) -> f32 {
	return max( max( waRim( p, waHollow0, waHollowLevel0 ), waRim( p, waHollow1, waHollowLevel1 ) ), max( waRim( p, waHollow2, waHollowLevel2 ), waRim( p, waHollow3, waHollowLevel3 ) ) );
}
fn waWetGround(waBank:texture_2d<f32>,waBankS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler, rgb: vec3f, p: vec3f, view: vec3f ) -> vec3f {
	let memory: f32 = step( .5, waShoreState.x );
	let top: f32 = max( .24, ( ( waShoreRange.z - waEye.w ) + .01 ) * memory );
	if ( ( ( waBankBounds.z <= 0. ) || ( ( p.y - waEye.w ) > top ) ) || ( ( p.y - waEye.w ) < -.055 ) ) {
		return rgb;
	}
	let bank: vec4f = waBeach(waBank,waBankS, p.xz );
	let band: f32 = step( -.48, bank.x ) * step( bank.x, .42 );
	if ( ( band < .5 ) && ( memory < .5 ) ) {
		return rgb;
	}
	let grain: f32 = read_waNoise(waNoise,waNoiseS, ( p.xz * .87 ) + vec2f( p.y * .54 ), .45 ).a;
	var film: f32 = .0;
	if ( band > .5 ) {
		film = waWetMask(waBank,waBankS,waSheet,waSheetS, p, bank, grain );
	}
	var fresh: f32 = .0;
	if ( memory > .5 ) {
		// Never wet above the highest run-up. Retained film dries per cell
		// with its porosity, so the dark edge breaks up instead of sliding.
		film *= 1. - smoothstep( waShoreRange.z - .002, waShoreRange.z + .008, p.y );
		let speck: f32 = read_waNoise(waNoise,waNoiseS, p.xz * .195, .0 ).r;
		let held: vec2f = waMemoryFilm( p, grain, speck );
		let ragged: f32 = smoothstep( .17, .43, ( held.x + ( .22 * ( grain - .5 ) ) ) + ( .12 * ( speck - .5 ) ) );
		let rim: f32 = waHollowRim( p );
		film = max( film, max( ragged * ( .62 + ( .38 * held.x ) ), rim ) );
		fresh = max( held.y * ragged, rim * .6 );
	}
	if ( waOptions.y == 15. ) {
		return vec3f( film );
	}
	let side: f32 = clamp( -dot( view.xz, bank.yz ), .0, 1. );
	let toe: f32 = 1. - smoothstep( .0, .034, abs( ( p.y - waEye.w ) - waWash(waBank,waBankS,waSheet,waSheetS, p.xz, bank.x ) ) );
	let gloss: f32 = ( pow( 1. - side, 4. ) * ( .009 + ( .026 * toe ) ) ) * grain;
	var dark: vec3f = rgb * ( ( .45 + ( .29 * grain ) ) - ( .094 * toe ) );
	if ( memory > .5 ) {
		// A fresh film is a thin mirror at grazing angles; old damp gravel is matte.
		// Water in the pores: darker and more saturated than dry gravel.
		let luma: f32 = dot( dark, vec3f( .3, .59, .11 ) );
		dark = max( vec3f( .0 ), mix( vec3f( luma ), dark, 1.2 ) ) * .86;
		let shine: vec3f = waSkyLight(waEnv,waEnvS, reflect( view, vec3f( .0, 1., .0 ) ), 2.5 );
		let glancing: f32 = pow( 1. - clamp( -view.y, .0, 1. ), 3. );
		dark = mix( dark, ( dark * .8 ) + ( ( shine * .42 ) * glancing ), fresh * ( .35 + ( .65 * grain ) ) );
	}
	return mix( rgb, dark + ( waSky.rgb * gloss ), film );
}
// Foam grows into connected rafts first. Tiny caps break the film only
// where it is thinning. Average the radiance of two advected films rather
// than smearing cell coordinates across a chart reset or a steep roller.
fn waRollScales(waNoise:texture_2d<f32>,waNoiseS:sampler, q: vec2f, m: f32 ) -> vec4f {
	let raft: f32 = read_waNoise(waNoise,waNoiseS, q * vec2f( .48, .35 ), max( .0, m - 1.42 ) ).a;
	let u: vec2f = vec2f( ( .78 * q.x ) + ( .626 * q.y ), ( .78 * q.y ) - ( .626 * q.x ) );
	let thread: f32 = read_waNoise(waNoise,waNoiseS, u * vec2f( 1.37, 2.24 ), max( .0, m + .59 ) ).a;
	let skin: vec2f = q + vec2f( .023 * ( thread - .5 ), .037 * ( raft - .5 ) );
	let lace: f32 = read_waNoise(waNoise,waNoiseS, skin * 4.68, max( .0, m + 1.91 ) ).a;
	return vec4f( raft, thread, lace, .0 );
}
fn waRollPores(waBubbles:texture_2d<f32>,waBubblesS:sampler, q: vec2f, s: vec4f, m: f32 ) -> vec4f {
	let skin: vec2f = q + vec2f( .023 * ( s.y - .5 ), .037 * ( s.x - .5 ) );
	return read_waBubbles(waBubbles,waBubblesS, skin * 6.13, max( .0, m + 2.49 ) );
}
fn waRollCover( s: vec4f, pores: vec4f, air: f32 ) -> vec4f {
	let raft: f32 = s.x;
	let thread: f32 = s.y;
	let lace: f32 = s.z;
	let cracks: f32 = ( ( ( raft - .5 ) * 1.24 ) + ( ( thread - .5 ) * .88 ) ) + ( ( lace - .5 ) * .54 );
	let stock: f32 = ( air * .84 ) + cracks;
	let islands: f32 = smoothstep( .22, .82, stock );
	let ends: f32 = smoothstep( .15, .55, stock + ( .54 * ( lace - .5 ) ) );
	let opacity: f32 = mix( .26 * ends, .928, islands );
	let hole: f32 = ( pores.r * ( 1. - ( .43 * smoothstep( .45, 1.16, stock ) ) ) ) * ( .71 + ( .67 * thread ) );
	let bubbles: f32 = clamp( ( ( 1. - ( .87 * hole ) ) + ( .14 * pores.g ) ) + ( .085 * ( pores.a - .5 ) ), .0, 1. );
	let cover: f32 = ( smoothstep( .006, .22, air ) * opacity ) * bubbles;
	let scatter: f32 = ( ( ( ( .56 + ( .32 * raft ) ) + ( .32 * thread ) ) + ( .35 * lace ) ) + ( .21 * pores.g ) ) - ( .18 * hole );
	return vec4f( cover, scatter, thread, lace );
}
fn waRollFilm(waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler, q: vec2f, air: f32, pixel: f32 ) -> vec4f {
	let m: f32 = log2( max( .001, pixel * 256. ) );
	let s: vec4f = waRollScales(waNoise,waNoiseS, q, m );
	return waRollCover( s, waRollPores(waBubbles,waBubblesS, q, s, m ), air );
}
// Exchange two material charts in the structure, ahead of the thresholds.
// A mix of finished films shows both at once and reads as a frame step.
fn waRollPair(waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler, q: vec2f, r: vec2f, w: f32, air: f32, pixel: f32 ) -> vec4f {
	let m: f32 = log2( max( .001, pixel * 256. ) );
	let v: f32 = 1. - w;
	let norm: f32 = 1. / sqrt( ( w * w ) + ( v * v ) );
	let a: vec4f = waRollScales(waNoise,waNoiseS, q, m );
	let b: vec4f = waRollScales(waNoise,waNoiseS, r, m );
	let mean: vec4f = vec4f( .5 );
	let s: vec4f = mean + ( ( ( ( a - mean ) * w ) + ( ( b - mean ) * v ) ) * norm );
	let centre: vec4f = vec4f( .28, .231, .231, .569 );
	let pores: vec4f = centre + ( ( ( ( waRollPores(waBubbles,waBubblesS, q, a, m ) - centre ) * w ) + ( ( waRollPores(waBubbles,waBubblesS, r, b, m ) - centre ) * v ) ) * norm );
	return waRollCover( s, clamp( pores, vec4f( .0 ), vec4f( 1. ) ), air );
}
// The HDR sheet stores a quarter-metre sector alongside the aeration.
// The small remainder has enough precision even at a submerged lens.
fn waReadSheet(waSheet:texture_2d<f32>,waSheetS:sampler, uv: vec2f ) -> vec4f {
	if ( ( ( waChart.x > 1.5 ) && ( waChart.x < 2.5 ) ) && ( waChart.w > 1.5 ) ) {
		let sampleUV: vec2f = ( floor( uv / waClip.zw ) + vec2f( .5 ) ) * waClip.zw;
		let hit: vec4f = read_waSheet(waSheet,waSheetS, sampleUV, .0 );
		let tile: f32 = floor( hit.z );
		return vec4f( hit.xy, clamp( ( hit.z - tile ) / .875, .0, 1. ), hit.w + ( .25 * tile ) );
	}
	return read_waSheet(waSheet,waSheetS, uv, .0 );
}
fn waCanopy(waEnv:texture_2d<f32>,waEnvS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler, d: vec3f, lod: f32 ) -> vec3f {
	if ( waPort.y < .5 ) {
		return waSkyLight(waEnv,waEnvS, d, lod );
	}
	let a: vec3f = abs( d );
	var panel: vec2f = vec2f( 0. );
	var q: vec2f = vec2f( 0. );
	if ( d.y > max( a.x, a.z ) ) {
		panel = vec2f( 1., 1. );
		q = d.xz / max( .0001, d.y );
	} else if ( -d.y > max( a.x, a.z ) ) {
		panel = vec2f( 2., 1. );
		q = vec2f( d.x, -d.z ) / max( .0001, -d.y );
	} else if ( a.x > a.z ) {
		if ( d.x > .0 ) {
			panel = vec2f( 1., 0. );
			q = vec2f( d.z, d.y ) / a.x;
		} else {
			panel = vec2f( 0., 1. );
			q = vec2f( -d.z, d.y ) / a.x;
		}
	} else {
		q = d.xy / max( .0001, a.z );
		if ( d.z > .0 ) {
			panel = vec2f( 2., 0. );
			q = vec2f( -q.x, q.y );
		}
	}
	let uv: vec2f = ( ( panel + vec2f( .5 ) ) + ( q * waFilter.x ) ) / vec2f( 3., 2. );
	let level: f32 = clamp( lod + waFilter.y, .0, waFilter.z );
	return read_waAirProbe(waAirProbe,waAirProbeS, uv, level ).rgb;
}
// The light-field lookup is parameterised by entry on the mean plane.
// A single backward correction accounts for lateral bending. A finite
// light source regularises the singularity where adjacent rays cross.
fn waBundle( ray: vec4f, depth: f32, softness: f32 ) -> f32 {
	let j: f32 = 1. + ( depth * ( ray.z + ( depth * ray.w ) ) );
	return min( 4.5, inverseSqrt( ( j * j ) + softness ) ) - 1.;
}
// At low sun the inverse footprint spans many incoming rays. Limit
// the coherent part as the footprint and angular spread increase.
fn waBundleDepth( depth: f32 ) -> f32 {
	let incidence: f32 = smoothstep( .04, .9, waSun.y );
	let lensPower: f32 = ( .74 + ( 2.49 * incidence ) ) / ( .77 + ( 1.15 * waMotion.z ) );
	return min( 1.05, depth ) * lensPower;
}
// Entry of the direct sunlight that reaches receiver r: solve e+d*B(e)=r on
// the mean plane with fixed-point steps on the stored ray field B (offset
// per metre of depth). The CPU twin is sunEntry in transit.js.
fn waEntry(waRays:texture_2d<f32>,waRaysS:sampler, r: vec3f, level: f32 ) -> vec2f {
	let d: f32 = max( .0, level - r.y );
	let still: vec3f = refract( -waSun.xyz, vec3f( .0, 1., .0 ), .7501875 );
	let b: vec2f = still.xz / max( .38, -still.y );
	var e: vec2f = r.xz - ( b * d );
	if ( ( waPool.z > .0 ) && ( d > .0 ) ) {
		for ( var i: i32 = 0; i < 2; i = i + 1 ) {
			let uv: vec2f = ( e - waPool.xy ) * waPool.z;
			e = r.xz - ( ( b + ( read_waRays(waRays,waRaysS, uv, .0 ).xy * waMargin( uv ) ) ) * d );
		}
	}
	return e;
}
// Sun visibility of a receiver: the straight air path above the level, or
// below it the refracted leg to its entry followed by the air path.
fn waSunReachAt( r: vec3f, entry: vec2f, level: f32, blur: f32 ) -> f32 {
	if ( waOccU0.w < .5 ) {
		return 1.;
	}
	if ( r.y >= level ) {
		return waSunOpen( r, waSun.xyz, .0005, 80., blur );
	}
	let top: vec3f = vec3f( entry.x, level, entry.y );
	let leg: vec3f = top - r;
	let span: f32 = max( .0001, length( leg ) );
	return waSunOpen( r, leg / span, .0005, span, blur ) * waSunOpen( top, waSun.xyz, .0005, 80., blur );
}
fn waIrradianceAt(waField:texture_2d<f32>,waFieldS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waRays:texture_2d<f32>,waRaysS:sampler, receiver: vec3f, foot: vec2f, lightLevel: f32, width: f32 ) -> f32 {
	let depth: f32 = lightLevel - receiver.y;
	let sun: f32 = ( waSun.w * smoothstep( .02, .31, waSun.y ) ) * ( 1. - ( .86 * waMotion.w ) );
	if ( ( ( ( ( sun < .001 ) || ( depth <= .0 ) ) || ( depth > 4. ) ) || ( width > .14 ) ) || ( waOpt.z <= .0 ) ) {
		return 0.;
	}
	// True sun leg from the receiver's own entry, not the vertical depth.
	let lengthIn: f32 = length( vec3f( receiver.x - foot.x, depth, receiver.z - foot.y ) );
	let entry: vec4f = waSite(waField,waFieldS, foot );
	let lod: f32 = max( .0, log2( max( .001, width * 21. ) ) );
	let drift: vec2f = waSolar.zw;
	let lens: vec4f = waSample(waAtlas,waAtlasS, foot - drift, waLightA, waTiles.x, max( .0, lod - 1.8 ) );
	let lensB: vec4f = waLightRipples(waAtlas,waAtlasS, foot, entry.xy, lod + .16 );
	var detail: vec4f = vec4f( 0. );
	if ( waTiles.z > .0 ) {
		detail = waSample(waAtlas,waAtlasS, ( foot + ( drift * .13 ) ) + waGrain.xy, waLightC, waTiles.z, max( .68, log2( max( .001, width * 83. ) ) ) );
	} else {
		detail = waSample(waAtlas,waAtlasS, ( ( foot * 2.83 ) + ( drift * .96 ) ) + waGrain.zw, waLightB, waTiles.y, lod + .72 );
	}
	let broad: f32 = waterBedFocus( vec2f( lens.w, lensB.w ), lengthIn, 1. );
	let narrow: f32 = waterBedFocus( vec2f( 1., detail.w ), lengthIn, 1. );
	var light: f32 = ( ( ( ( .81 * broad ) + ( .37 * narrow ) ) + ( ( .16 * broad ) * narrow ) ) + ( .33 * max( .0, narrow - .41 ) ) ) * waOpt.z;
	if ( waPool.z > .0 ) {
		let still: vec3f = refract( -waSun.xyz, vec3f( 0., 1., 0. ), .7501875 );
		let plain: vec2f = receiver.xz - ( still.xz * ( depth / max( .38, -still.y ) ) );
		let uv: vec2f = ( plain - waPool.xy ) * waPool.z;
		let hit: vec2f = ( foot - waPool.xy ) * waPool.z;
		let initial: vec4f = read_waRays(waRays,waRaysS, uv, .0 );
		let d: f32 = waBundleDepth( depth );
		let rays: vec4f = read_waRays(waRays,waRaysS, hit, .0 );
		let softness: f32 = ( .09 + ( width * 9.2 ) ) + ( .067 * waMotion.z );
		var glow: f32 = waBundle( rays, d, softness ) + .066;
		glow = mix( glow, waBundle( initial, d, softness + .11 ) + .10, .25 );
		let trust: f32 = ( ( waMargin( hit ) * waMargin( uv ) ) * smoothstep( .0, .13, depth ) ) * ( 1. - smoothstep( .68, 1.64, depth ) );
		light = mix( light, waOpt.z * ( ( ( .51 * broad ) + ( .11 * narrow ) ) + ( .72 * glow ) ), trust * .89 );
	}
	return ( ( clamp( light, -.82, 4.2 ) * min( 1., sun * entry.a ) ) * ( 1. - smoothstep( .056, .139, width ) ) ) * smoothstep( .002, .17, waOpt.y );
}
fn waIrradiance(waField:texture_2d<f32>,waFieldS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waRays:texture_2d<f32>,waRaysS:sampler, receiver: vec3f, lightLevel: f32, width: f32 ) -> f32 {
	return waIrradianceAt(waField,waFieldS,waAtlas,waAtlasS,waRays,waRaysS, receiver, waEntry(waRays,waRaysS, receiver, lightLevel ), lightLevel, width );
}
fn waExtinction() -> vec3f {
	return vec3f( .32, .107, .079 ) + ( vec3f( .82, .5, .49 ) * waTone.w );
}
fn waAirIntegral( u: f32 ) -> f32 {
	let s: f32 = u * u;
	return u * ( 1. + ( s * ( -.6666667 + ( .2 * s ) ) ) );
}
fn waAirJet( eye: vec3f, ray: vec3f, path: f32, station: f32, jet: vec4f, above: f32 ) -> vec2f {
	if ( jet.w < .0001 ) {
		return vec2f( .0 );
	}
	let size: vec3f = vec3f( waPlumeBox.w * mix( 1., .73, above ), jet.z, jet.y );
	let centre: vec3f = vec3f( waPlume.x + ( station * waPlume.y ), waPlume.z + ( mix( -.21, .36, above ) * jet.z ), jet.x );
	let a: vec3f = ( eye - centre ) / size;
	let d: vec3f = ray / size;
	let dd: f32 = dot( d, d );
	let nearT: f32 = -dot( a, d ) / dd;
	let foot: vec3f = a + ( d * nearT );
	let peak: f32 = 1. - dot( foot, foot );
	if ( peak <= .0 ) {
		return vec2f( .0 );
	}
	let radius: f32 = sqrt( peak / dd );
	let lo: f32 = max( .0, nearT - radius );
	let hi: f32 = min( path, nearT + radius );
	if ( hi <= lo ) {
		return vec2f( .0 );
	}
	let integral: f32 = waAirIntegral( ( hi - nearT ) / radius ) - waAirIntegral( ( lo - nearT ) / radius );
	let weight: f32 = ( ( ( jet.w * peak ) * peak ) * radius ) * integral;
	return vec2f( weight, weight * clamp( nearT, lo, hi ) );
}
// Airborne droplets occupy a different volume from the bubbles below
// the impact. Clip to the first opaque or water surface along this ray.
fn waMistLight(waSheetDepth:texture_depth_2d,waDepth:texture_depth_2d,waNoise:texture_2d<f32>,waNoiseS:sampler, rgb: vec3f, eye: vec3f, sight: vec3f, uv: vec2f ) -> vec3f {
	let ray: vec3f = normalize( sight );
	var d: f32 = read_waSheetDepth(waSheetDepth, uv );
	if ( waOpt.w > .5 ) {
		d = 1. - d;
	}
	let path: f32 = min( waDistance(waDepth, uv ), waClip.x / ( ( 1. - d ) + ( d * ( waClip.x / waClip.y ) ) ) );
	var reach: f32 = min( 23., length( sight ) * path );
	let end: vec3f = eye + ( reach * ray );
	if ( ( ( ( min( eye.z, end.z ) > waMistBox.y ) || ( max( eye.z, end.z ) < waMistBox.x ) ) || ( min( eye.y, end.y ) > waMistBox.z ) ) || ( max( eye.y, end.y ) < waPlume.z ) ) {
		return rgb;
	}
	if ( ray.y < -.00001 ) {
		reach = min( reach, ( waPlume.z - eye.y ) / ray.y );
	}
	var mass: f32 = .0;
	var sheen: f32 = .0;
	let clock: f32 = waChart.y;
	for ( var j: i32 = 0; j < i32( waInside.z ); j = j + 1 ) {
		var jet: vec4f = waMist0;
		if ( j == 1 ) {
			jet = waMist1;
		}
		if ( j == 2 ) {
			jet = waMist2;
		}
		if ( j == 3 ) {
			jet = waMist3;
		}
		if ( j == 4 ) {
			jet = waMist4;
		}
		if ( j == 5 ) {
			jet = waMist5;
		}
		if ( j == 6 ) {
			jet = waMist6;
		}
		if ( j == 7 ) {
			jet = waMist7;
		}
		let weight: f32 = waAirJet( eye, ray, reach, f32( j ), jet, 1. ).x;
		if ( weight > .0001 ) {
			// A surface's silhouette can split the path. Do not drag a noise
			// sample between disjoint puffs or along the clipped water depth.
			let centre: vec3f = vec3f( waPlume.x + ( f32( j ) * waPlume.y ), waPlume.z + ( .36 * jet.z ), jet.x );
			let t: f32 = max( .17, length( centre - eye ) );
			let p: vec3f = eye + ( ray * t );
			let lod: f32 = max( .0, log2( max( .001, ( ( t * waClip.w ) * 137. ) / waLens.y ) ) );
			let drift: vec3f = vec3f( .09, .54, .32 );
			let q: vec3f = p - ( drift * clock );
			let a: f32 = read_waNoise(waNoise,waNoiseS, q.xy * 1.35, lod ).a;
			let b: f32 = read_waNoise(waNoise,waNoiseS, q.zy * 1.93, lod + .4 ).a;
			let chart: vec3f = q + vec3f( .076 * ( a - .5 ), .084 * ( b - .5 ), .071 * ( a - b ) );
			let foam: f32 = read_waNoise(waNoise,waNoiseS, chart.xz * 3.13, lod + 1.12 ).a;
			let veil: f32 = read_waNoise(waNoise,waNoiseS, vec2f( chart.x - ( .51 * chart.z ), chart.y + ( .26 * chart.z ) ) * 6.63, lod + 2.4 ).a;
			let fine: f32 = read_waNoise(waNoise,waNoiseS, vec2f( chart.z + ( .24 * chart.y ), chart.y - ( .51 * chart.x ) ) * 11.19, lod + 3.1 ).a;
			let stock: f32 = max( .0, ( ( ( ( .49 + ( 1.15 * ( a - .5 ) ) ) + ( 1.2 * ( b - .5 ) ) ) + ( .78 * ( foam - .5 ) ) ) + ( .76 * ( veil - .5 ) ) ) + ( .43 * ( fine - .5 ) ) );
			mass += weight * stock;
			sheen += ( weight * stock ) * veil;
		}
	}
	if ( mass < .0001 ) {
		return rgb;
	}
	let opacity: f32 = .86 * ( 1. - exp( -mass * waChart.z ) );
	let back: f32 = pow( max( .0, dot( ray, waSun.xyz ) ), 4. );
	let light: vec3f = ( waSky.rgb * ( .43 + ( ( .32 * sheen ) / mass ) ) ) + ( ( waLight.rgb * ( .39 + ( .51 * back ) ) ) * min( 1.2, waSun.w ) );
	return mix( rgb, light, opacity );
}
fn waAerated(waNoise:texture_2d<f32>,waNoiseS:sampler, rgb: vec3f, eye: vec3f, ray: vec3f, path: f32, pixel: f32 ) -> vec3f {
	if ( ( ( waPlume.w < .001 ) || ( path < .001 ) ) || ( waVolume.w <= .0 ) ) {
		return rgb;
	}
	var reach: f32 = min( 14., path );
	let end: vec3f = eye + ( ray * reach );
	if ( ( ( ( min( eye.z, end.z ) > waPlumeBox.y ) || ( max( eye.z, end.z ) < waPlumeBox.x ) ) || ( max( eye.y, end.y ) < waPlumeBox.z ) ) || ( min( eye.y, end.y ) > waPlume.z ) ) {
		return rgb;
	}
	// Free air above the basin contributes no bubble extinction.
	var beginAt: vec3f = eye;
	var skip: f32 = .0;
	if ( eye.y > waPlume.z ) {
		if ( ray.y >= -.00001 ) {
			return rgb;
		}
		skip = ( waPlume.z - eye.y ) / ray.y;
		beginAt = eye + ( skip * ray );
		reach -= skip;
	} else if ( ray.y > .00001 ) {
		reach = min( reach, ( waPlume.z - eye.y ) / ray.y );
	}
	if ( reach <= .0 ) {
		return rgb;
	}
	var air: vec2f = vec2f( .0 );
	for ( var j: i32 = 0; j < i32( waInside.z ); j = j + 1 ) {
		var jet: vec4f = waJet0;
		if ( j == 1 ) {
			jet = waJet1;
		}
		if ( j == 2 ) {
			jet = waJet2;
		}
		if ( j == 3 ) {
			jet = waJet3;
		}
		if ( j == 4 ) {
			jet = waJet4;
		}
		if ( j == 5 ) {
			jet = waJet5;
		}
		if ( j == 6 ) {
			jet = waJet6;
		}
		if ( j == 7 ) {
			jet = waJet7;
		}
		air += waAirJet( beginAt, ray, reach, f32( j ), jet, .0 );
	}
	if ( air.x <= .0001 ) {
		return rgb;
	}
	let t: f32 = ( air.y / air.x ) + skip;
	let p: vec3f = eye + ( ray * t );
	let lod: f32 = max( .0, log2( max( .001, ( t * pixel ) * 123. ) ) );
	let q: vec2f = vec2f( p.x + ( .66 * p.z ), p.y - ( .32 * p.z ) );
	let warp: f32 = read_waNoise(waNoise,waNoiseS, ( q * .47 ) - ( vec2f( .04, .11 ) * waClock.x ), lod ).a;
	let chart: vec2f = q + ( vec2f( .27, .18 ) * ( warp - .5 ) );
	let core: f32 = read_waNoise(waNoise,waNoiseS, ( chart * 1.13 ) + ( vec2f( -.02, .36 ) * waClock.x ), lod + .41 ).a;
	let g: f32 = read_waNoise(waNoise,waNoiseS, ( chart * 4.8 ) - ( vec2f( .0, .68 ) * waClock.x ), lod + 1.15 ).a;
	let flecks: f32 = read_waNoise(waNoise,waNoiseS, ( chart * 17.4 ) - ( vec2f( .1, 2.4 ) * waClock.x ), lod + 1.62 ).a;
	let opacity: f32 = 1. - exp( ( -air.x * max( .1, ( ( .53 + ( 1.91 * ( core - .5 ) ) ) + ( .74 * g ) ) + ( .41 * ( flecks - .5 ) ) ) ) * waVolume.w );
	let depth: f32 = max( .0, waPlume.z - p.y );
	let illumination: vec3f = ( waSky.rgb * ( .24 + ( .29 * waSun.w ) ) ) * exp( -depth * 1.44 );
	let glow: vec3f = mix( waTone.rgb, illumination, .74 + ( .25 * g ) ) + ( ( waSky.rgb * .42 ) * smoothstep( .64, .84, flecks ) );
	let loss: vec3f = exp( -waExtinction() * t );
	return mix( rgb, ( glow * loss ) + ( ( waTone.rgb * ( vec3f( 1. ) - loss ) ) * .81 ), opacity );
}
// Light reaching a submerged receiver relative to its dry opaque colour.
// The direct share waTransit.x passes the entry with the Fresnel
// transmission waTransit.y, is extinguished along the refracted sun leg,
// can be blocked and is the only share that caustics modulate. The diffuse
// share follows the depth with an average cosine of about 0.83.
fn waLightLeg( r: vec3f, entry: vec2f, level: f32, open: f32, focus: f32 ) -> vec3f {
	let d: f32 = max( .0, level - r.y );
	let leg: f32 = length( vec3f( entry.x - r.x, d, entry.y - r.z ) );
	let loss: vec3f = waExtinction();
	let k: f32 = waTransit.x;
	let gain: vec3f = max( vec3f( .0 ), vec3f( 1. ) + ( vec3f( 1., .987, .85 ) * ( focus / max( .2, k ) ) ) );
	return ( exp( -loss * ( d * 1.2 ) ) * ( 1. - k ) ) + ( ( exp( -loss * leg ) * gain ) * ( ( k * waTransit.y ) * open ) );
}
fn waColumn( rgb: vec3f, path: f32, towardLight: f32 ) -> vec3f {
	let loss: vec3f = waExtinction();
	let ambient: vec3f = waTone.rgb * ( .55 + ( .58 * towardLight ) );
	return mix( ambient, rgb, exp( -loss * path ) );
}
// Scatter sunlight along the actual submerged segment, stopping at
// either the opaque receiver or the first interface. The entry points
// sample the same canopy visibility and ray bundles as the bed lighting.
fn waScatter(waField:texture_2d<f32>,waFieldS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waRays:texture_2d<f32>,waRaysS:sampler, eye: vec3f, view: vec3f, path: f32 ) -> vec3f {
	let sun: f32 = ( waSun.w * smoothstep( .02, .42, waSun.y ) ) * ( 1. - ( .91 * waMotion.w ) );
	if ( ( ( sun <= .001 ) || ( path < .038 ) ) || ( waVolume.w <= .0 ) ) {
		return vec3f( .0 );
	}
	let incoming: vec3f = refract( -waSun.xyz, vec3f( .0, 1., .0 ), .7501875 );
	let alignment: f32 = clamp( -dot( view, incoming ), .0, 1. );
	let phase: f32 = ( .47 + ( .79 * alignment ) ) + ( 3.1 * pow( alignment, 14. ) );
	let span: f32 = min( 3.9, path );
	if ( waPool.z <= .0 ) {
		if ( ( waMedium.w < .5 ) && ( waSection.w < .5 ) ) {
			return vec3f( .0 );
		}
		// Closed-form single scattering for views without a light atlas.
		// Cover above the camera and along the ray attenuates incident sun.
		let depth: f32 = max( .0, waMedium.x - eye.y );
		let attenuation: f32 = .77 + ( .38 * max( .0, -view.y ) );
		let integral: f32 = ( 1. - exp( -attenuation * span ) ) / attenuation;
		let exposure: f32 = waSite(waField,waFieldS, eye.xz + ( ( view.xz * span ) * .42 ) ).a;
		return ( waLight.xyz * vec3f( .39, .92, .99 ) ) * ( ( ( ( ( ( .086 * phase ) * integral ) * exp( -.51 * depth ) ) * min( sun, 1.52 ) ) * exposure ) * waVolume.w );
	}
	var integral: f32 = .0;
	let jitter: f32 = read_waNoise(waNoise,waNoiseS, ( view.xy * .43 ) + ( view.z * vec2f( .17, .61 ) ), .0 ).x;
	for ( var i: i32 = 0; i < 8; i = i + 1 ) {
		let s: f32 = ( ( f32( i ) + .45 ) + ( .10 * jitter ) ) * .125;
		let t: f32 = ( s * s ) * span;
		let at: vec3f = eye + ( view * t );
		let d: f32 = max( .0, waMedium.x - at.y );
		let foot: vec2f = at.xz - ( incoming.xz * ( d / max( .40, -incoming.y ) ) );
		let uv: vec2f = ( foot - waPool.xy ) * waPool.z;
		let ray: vec4f = read_waRays(waRays,waRaysS, uv, .0 );
		let flux: f32 = 1. + ( ( .42 * waMargin( uv ) ) * waBundle( ray, waBundleDepth( d ), .24 ) );
		var gate: f32 = waSite(waField,waFieldS, foot ).a;
		// Shafts start only where declared occluders leave the entry sunlit.
		if ( waOccU0.w > .5 ) {
			gate *= waSunOpen( vec3f( foot.x, waMedium.x, foot.y ), waSun.xyz, .0005, 80., .004 );
		}
		integral += ( ( ( 2. * s ) * gate ) * flux ) * exp( ( -.80 * t ) - ( .44 * d ) );
	}
	let colour: vec3f = waLight.xyz * vec3f( .46, .93, .91 );
	return colour * ( ( ( ( ( ( integral * span ) * .125 ) * .055 ) * phase ) * min( sun, 1.52 ) ) * waVolume.w );
}
// Sparse suspended flecks. Intersect two stacks of world-aligned planes
// and integrate each tiny grain over the pixel, fading out at both ends.
// No screen-space dust or history follows a rotating camera.
fn waFlecks(waNoise:texture_2d<f32>,waNoiseS:sampler, start: vec3f, ray: vec3f, path: f32, pixel: f32 ) -> f32 {
	let nz: f32 = abs( ray.z );
	if ( nz < .24 ) {
		return 0.;
	}
	let stride: f32 = sign( ray.z );
	let tile: f32 = floor( start.z / .288 ) + ( .5 + ( .5 * stride ) );
	var sum: f32 = .0;
	for ( var i: i32 = 0; i < 7; i = i + 1 ) {
		let slice: f32 = tile + ( f32( i ) * stride );
		let t: f32 = ( ( slice * .288 ) - start.z ) / ray.z;
		if ( t >= min( 1.69, path ) ) {
			break;
		}
		var p: vec2f = ( start.xy + ( ray.xy * t ) ) * 9.4;
		p += vec2f( .159 * sin( ( 1.13097336 * waClock.x ) + slice ), .118 * cos( ( .81681409 * waClock.x ) + ( slice * 3.1 ) ) );
		let r: vec4f = read_waNoise(waNoise,waNoiseS, ( ( floor( p ) + ( vec2f( 53., 79. ) * slice ) ) + vec2f( .5 ) ) * .00390625, .0 );
		if ( r.z < .68 ) {
			continue;
		}
		let offset: vec2f = ( ( fract( p ) - vec2f( .13 ) ) - ( r.xy * .74 ) ) / 9.4;
		let size: f32 = ( .00046 + ( ( .00104 * r.y ) * r.y ) ) * waTransit.z;
		let footprint: f32 = max( .00035, ( t * pixel ) * .72 );
		let radius: f32 = ( ( size * size ) + ( footprint * footprint ) ) + ( .000009 * ( 1. - smoothstep( .0, .45, t ) ) );
		let bright: f32 = ( ( exp( -dot( offset, offset ) / radius ) * size ) * size ) / radius;
		let fade: f32 = ( smoothstep( .04, .31, t ) * ( 1. - smoothstep( 1.07, 1.69, t ) ) ) * smoothstep( .0, .056, path - t );
		sum += ( fade * bright ) * ( .33 + ( .67 * r.a ) );
	}
	return sum * smoothstep( .24, .75, nz );
}
fn waSuspended(waNoise:texture_2d<f32>,waNoiseS:sampler, eye: vec3f, view: vec3f, path: f32, pixel: f32 ) -> vec3f {
	if ( ( ( waOptions.w <= .0 ) || ( waPort.x <= .0 ) ) || ( path < .055 ) ) {
		return vec3f( .0 );
	}
	let start: vec3f = eye - vec3f( waClock.z, 0., waClock.w * 4.6 );
	var motes: f32 = waFlecks(waNoise,waNoiseS, start, view, path, pixel ) + waFlecks(waNoise,waNoiseS, start.zyx, view.zyx, path, pixel );
	// The vertical ray misses both upright stacks. Fade in horizontal
	// slices for the close-up lens as the shot turns towards the sky.
	if ( ( waTransit.z > 1. ) && ( abs( view.y ) > .48 ) ) {
		let k: f32 = smoothstep( .48, .91, abs( view.y ) ) * smoothstep( 1., 1.6, waTransit.z );
		motes += k * waFlecks(waNoise,waNoiseS, start.xzy, view.xzy, path, pixel );
	}
	return ( vec3f( .82, .99, .87 ) * ( ( .22 * waOptions.w ) * motes ) ) * ( .42 + ( .58 * min( waSun.w, 1. ) ) );
}
// In a falling sheet or a turning lip air is carried *above* pool
// level. Bound the cloud by the first exit, then hand off to waAerated.
fn waFilmAir(waNoise:texture_2d<f32>,waNoiseS:sampler, rgb: vec3f, eye: vec3f, ray: vec3f, path: f32, pixel: f32 ) -> vec3f {
	if ( ( ( ( waWashState.z <= .003 ) || ( waVolume.w <= .0 ) ) || ( waChart.z <= .0 ) ) || ( path < .012 ) ) {
		return rgb;
	}
	let fall: f32 = 1. - step( 1.5, waChart.x );
	var load: f32 = ( waWashState.z * waChart.z ) * smoothstep( .0, .11, eye.y - waPlume.z );
	load *= mix( .45 + ( .55 * smoothstep( .1, 1.3, waWashState.w ) ), smoothstep( .18, 1.1, waWashState.w ), fall );
	if ( load <= .002 ) {
		return rgb;
	}
	var reach: f32 = min( .57, path );
	if ( ray.y < -.001 ) {
		reach = min( reach, ( waPlume.z - eye.y ) / ray.y );
	}
	if ( reach <= .01 ) {
		return rgb;
	}
	// Two decorrelated projections move with the stream. The short
	// optical path limits the parallax error near a disintegrating edge.
	let t: f32 = waClock.x;
	let p: vec3f = eye + ( ray * ( .49 * reach ) );
	let q: vec2f = vec2f( p.x - ( .32 * p.z ), p.y - ( .58 * p.z ) );
	let lod: f32 = max( .0, log2( max( .001, ( pixel * reach ) * 236. ) ) );
	let mass: f32 = read_waNoise(waNoise,waNoiseS, ( q * 1.82 ) + ( vec2f( .13, .96 + ( 2.42 * fall ) ) * t ), lod ).a;
	let u: vec2f = vec2f( p.x + ( .69 * p.y ), p.z - ( .41 * p.y ) ) + ( vec2f( .06, .12 ) * ( mass - .5 ) );
	let foam: f32 = read_waNoise(waNoise,waNoiseS, ( u * 4.8 ) + ( vec2f( .57 * fall, -2.61 ) * t ), lod + 1. ).a;
	let air: f32 = read_waNoise(waNoise,waNoiseS, ( q * 16.1 ) + ( vec2f( .38, 3.54 + ( 2.41 * fall ) ) * t ), lod + 2.35 ).a;
	let volume: f32 = max( .17, ( ( .95 + ( 2.38 * ( mass - .5 ) ) ) + ( 1.35 * ( foam - .5 ) ) ) + ( .57 * ( air - .5 ) ) );
	let opacity: f32 = 1. - exp( ( ( ( -load * waVolume.w ) * reach ) * mix( 2.9, 8.5, fall ) ) * volume );
	let light: vec3f = mix( waTone.rgb, waSky.rgb, ( .23 + ( .24 * foam ) ) + ( .16 * smoothstep( .57, .76, air ) ) );
	return mix( rgb, light * ( .42 + ( .59 * min( 1.2, waSun.w ) ) ), opacity );
}
fn waBedLight(waRays:texture_2d<f32>,waRaysS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler, rgb: vec3f, point: vec3f, width: f32 ) -> vec3f {
	let entry: vec2f = waEntry(waRays,waRaysS, point, waMedium.x );
	let open: f32 = waSunReachAt( point, entry, waMedium.x, width );
	let focus: f32 = waIrradianceAt(waField,waFieldS,waAtlas,waAtlasS,waRays,waRaysS, point, entry, waMedium.x, width ) * open;
	return rgb * waLightLeg( point, entry, waMedium.x, open, focus );
}
fn waInterfaceDepth(waSheetDepth:texture_depth_2d, uv: vec2f ) -> f32 {
	var d: f32 = read_waSheetDepth(waSheetDepth, uv );
	if ( waOpt.w > .5 ) {
		d = 1. - d;
	}
	return waPort.x / ( ( 1. - d ) + ( d * ( waPort.x / waClip.y ) ) );
}
fn waDive(waField:texture_2d<f32>,waFieldS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler,waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler,waBedDepth:texture_depth_2d,waBed:texture_2d<f32>,waBedS:sampler,waRays:texture_2d<f32>,waRaysS:sampler, eye: vec3f, view: vec3f, distanceToBed: f32, opaque: vec3f, exitDistance: f32, mode: f32, filmUV: vec2f ) -> vec3f {
	var path: f32 = distanceToBed;
	var colour: vec3f = opaque;
	let pixel: f32 = waClip.w / max( .001, waLens.y );
	let towardLight: f32 = clamp( dot( view, waSun.xyz ), .0, 1. );
	// Receiver weights for the optical diagnostics: window to the air,
	// resolved reflection (screen, survey) and the probe or column miss.
	var wWindow: f32 = .0;
	var wScreen: f32 = 1.;
	var wSurvey: f32 = .0;
	var wProbe: f32 = .0;
	if ( ( exitDistance < distanceToBed ) && ( exitDistance < ( waClip.y * .996 ) ) ) {
		path = exitDistance;
		let surface: vec3f = eye + ( view * path );
		let p: vec2f = surface.xz;
		let width: f32 = ( path * pixel ) / max( .09, abs( view.y ) );
		let lod: f32 = clamp( log2( max( .001, width * 21. ) ), .0, 6. );
		let field: vec4f = waSite(waField,waFieldS, p );
		let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
		var slope: vec2f = waWindBand(waAtlas,waAtlasS, p - waPhase.zw, waBandA, waTiles.x, max( .0, lod - 1.8 ), waTurnA ).xy * ( .26 + ( .57 * weather.x ) );
		slope += waMoving(waAtlas,waAtlasS, p, field.xy + waInside.xy, lod ).xy * ( .49 + ( .76 * weather.y ) );
		if ( waTiles.z > .0 ) {
			slope += waSample(waAtlas,waAtlasS, ( p + ( waPhase.zw * .13 ) ) + waGrain.xy, waBandC, waTiles.z, max( .0, log2( max( .001, width * 83. ) ) ) ).xy * .135;
		}
		let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
		var history: vec4f = vec4f( 0. );
		if ( waDynamics.x > .0 ) {
			let dx: vec2f = vec2f( waDynamics.x, .0 );
			let dz: vec2f = vec2f( .0, waDynamics.y );
			let ax: f32 = read_waHistory(waHistory,waHistoryS, q + dx, 0. ).x - read_waHistory(waHistory,waHistoryS, q - dx, 0. ).x;
			let az: f32 = read_waHistory(waHistory,waHistoryS, q + dz, 0. ).x - read_waHistory(waHistory,waHistoryS, q - dz, 0. ).x;
			slope += ( vec2f( ax, az ) * waDynamics.zw ) * ( .5 * waMargin( q ) );
			history = read_waHistory(waHistory,waHistoryS, q, 0. ) * waMargin( q );
		}
		let bank: vec4f = waBeach(waBank,waBankS, p );
		slope *= mix( .48, 1., smoothstep( .0, .32, bank.x ) );
		let streak: vec2f = waTraces(waSheet,waSheetS, p, width );
		slope += waContactSlope(waField,waFieldS, p, bank, width, field, streak );
		var n: vec3f = normalize( vec3f( ( slope.x * waOpt.y ) + waSection.x, -1., ( slope.y * waOpt.y ) + waSection.y ) );
		var entrained: f32 = .0;
		var folded: f32 = .0;
		var spraySide: f32 = .0;
		var chute: f32 = .0;
		var skin: vec4f = vec4f( .0 );
		if ( ( waMedium.w > .5 ) && ( waChart.x > .5 ) ) {
			let data: vec4f = waReadSheet(waSheet,waSheetS, filmUV );
			var oct: vec2f = ( data.xy * 2. ) - vec2f( 1. );
			let ny: f32 = ( 1. - abs( oct.x ) ) - abs( oct.y );
			if ( ny < .0 ) {
				oct = ( vec2f( 1. ) - abs( oct.yx ) ) * ( ( step( vec2f( 0. ), oct ) * 2. ) - 1. );
			}
			var surfaceN: vec3f = normalize( vec3f( oct.x, ny, oct.y ) );
			if ( dot( surfaceN, view ) > .0 ) {
				surfaceN = -surfaceN;
			}
			n = normalize( surfaceN + ( vec3f( slope.x, .0, slope.y ) * .71 ) );
			entrained = data.z * waChart.z;
			if ( ( waChart.x > 1.5 ) && ( waChart.x < 2.5 ) ) {
				// The face seen from the pocket carries the same stretched
				// patches of foam as its top. A vertical fold needs its own UV.
				folded = 1.;
				let arc: f32 = select( ( data.w * 10. ) - 7., data.w, waChart.w > 1.5 );
				let st: vec2f = vec2f( p.x, arc );
				let footprint: f32 = ( path * pixel ) / max( .12, abs( dot( surfaceN, view ) ) );
				skin = waRollFilm(waNoise,waNoiseS,waBubbles,waBubblesS, st, entrained, footprint );
				let wrinkles: vec2f = read_waNoise(waNoise,waNoiseS, st * 1.76, max( 0., log2( max( .001, footprint * 343. ) ) ) ).xy - vec2f( .5 );
				let tangent: vec3f = normalize( ( vec3f( 1., .0, .0 ) - ( surfaceN * surfaceN.x ) ) + vec3f( .0, .0001, .0 ) );
				let perturb: vec3f = ( tangent * wrinkles.x ) + ( cross( surfaceN, tangent ) * wrinkles.y );
				spraySide = clamp( entrained * ( .55 + ( .86 * skin.x ) ), .0, 1. );
				n = normalize( n + ( perturb * ( .18 + ( .53 * spraySide ) ) ) );
			} else if ( ( waChart.x < 1.5 ) && ( data.w < .65 ) ) {
				entrained = max( .0, ( data.z - .37 ) / .63 ) * waChart.z;
				let travel: f32 = ( data.w - .15 ) / .62;
				chute = smoothstep( -.02, .08, travel );
				let st: vec2f = vec2f( p.x, travel - waChart.y );
				let footprint: f32 = ( path * pixel ) / max( .12, abs( dot( surfaceN, view ) ) );
				let filterLod: f32 = max( .0, log2( max( .001, footprint * 365. ) ) );
				let tongue: f32 = read_waNoise(waNoise,waNoiseS, st * vec2f( .61, .44 ), filterLod ).a - .5;
				let slip: vec2f = st + ( vec2f( .13, .082 ) * tongue );
				let fibre: f32 = read_waNoise(waNoise,waNoiseS, slip * vec2f( 2.74, .94 ), filterLod + .3 ).a;
				let stria: f32 = read_waNoise(waNoise,waNoiseS, slip * vec2f( 6.6, 2.1 ), filterLod + .78 ).a;
				let ripple: vec2f = read_waNoise(waNoise,waNoiseS, slip * vec2f( 9.2, 4.1 ), filterLod + 1.5 ).xy - vec2f( .5 );
				let tangent: vec3f = normalize( ( vec3f( 1., .0, .0 ) - ( surfaceN * surfaceN.x ) ) + vec3f( .0, .0001, .0 ) );
				n = normalize( n + ( chute * ( ( tangent * ( ( ( .43 * ( fibre - .5 ) ) + ( .2 * tongue ) ) + ( .19 * ripple.x ) ) ) + ( cross( surfaceN, tangent ) * ( ( .32 * ( stria - .5 ) ) + ( .27 * ripple.y ) ) ) ) ) );
				spraySide = clamp( entrained * ( ( .65 + ( .86 * fibre ) ) + ( .85 * ( stria - .5 ) ) ), .0, 1. ) * chute;
			}
		}
		let cosI: f32 = clamp( dot( -view, n ), 0., 1. );
		let k: f32 = 1. - ( 1.776889 * ( 1. - ( cosI * cosI ) ) );
		let snellWindow: f32 = smoothstep( .0, max( .0023, pixel * 2.15 ) + ( .115 * spraySide ), k );
		let f: f32 = waFresnel( sqrt( max( .0, k ) ) );
		let across: vec3f = refract( view, n, 1.333 );
		var outside: vec3f = vec3f( 0. );
		if ( k > .0 ) {
			outside = waCanopy(waEnv,waEnvS,waAirProbe,waAirProbeS, across, lod );
			if ( chute > .0 ) {
				// A shelf a few centimetres beyond the rear face hides the
				// distant environment. Trace the exit ray on the dry capture.
				let gap: f32 = -dot( view, waFrame[2] ) * ( path - distanceToBed );
				let dry: vec4f = waRefract(waDepth, surface, across, surface.y + 5., min( 1.5, distanceToBed ), gap );
				let seen: vec3f = read_waColour(waColour,waColourS, dry.xy, .0 ).rgb;
				let above: f32 = smoothstep( -.21, .17, across.y );
				var fallback: vec3f = mix( waTone.rgb + ( waSky.rgb * .093 ), outside, above );
				let confidence: f32 = waMargin( filmUV ) * smoothstep( .0, .19, -dot( across, waFrame[2] ) );
				let local: f32 = 1. - smoothstep( .28, 1.72, distanceToBed );
				fallback = mix( fallback, opaque, .54 * local );
				outside = mix( outside, mix( fallback, seen, dry.w * confidence ), chute );
			}
			if ( folded > .5 ) {
				// Rays leaving a falling lip downward re-enter the pool. The
				// far-side radiance is limited by the water below the cavity.
				let opening: f32 = smoothstep( -.19, .26, across.y );
				let pool: vec3f = ( waTone.rgb * ( .82 + ( .63 * field.a ) ) ) + ( waSky.rgb * ( .045 + ( .13 * skin.w ) ) );
				outside = mix( pool, outside, opening );
			}
			let disc: f32 = pow( max( .0, dot( across, waSun.xyz ) ), 3400. );
			var open: f32 = 1.;
			if ( waOccU0.w > .5 ) {
				open = waSunOpen( surface, waSun.xyz, .0005, 80., width );
			}
			outside += waLight.xyz * ( ( ( ( disc * waSun.w ) * field.a ) * 6. ) * open );
		}
		// Total internal reflection beyond the window: march the reflected
		// ray to the opaque layer, then the survey, then the local probe.
		let bounce: vec3f = reflect( view, n );
		let floorGuess: f32 = .34 / max( .06, -bounce.y );
		let facing: f32 = -dot( view, waFrame[2] );
		let hit: vec4f = waRefract(waDepth, surface, bounce, waMedium.x, floorGuess, facing * ( path - distanceToBed ) );
		let screen: vec2f = hit.xy;
		var floorPoint: vec3f = eye + ( waView( screen ) * hit.z );
		var valid: f32 = hit.w;
		if ( valid <= .0 ) {
			floorPoint = surface + ( bounce * floorGuess );
		}
		var bed: vec3f = read_waColour(waColour,waColourS, screen, 0. ).rgb;
		var viaSurvey: f32 = .0;
		if ( ( waVolume.x > .0 ) && ( valid < .999 ) ) {
			let bedHit: vec4f = waBedHit(waBedDepth, surface, bounce, floorGuess );
			if ( bedHit.w > .001 ) {
				// A rejected screen ray can point beyond the far plane. Never
				// blend that invalid position into a valid partial survey return.
				let before: f32 = valid;
				valid = mix( valid, 1., bedHit.w );
				let weight: f32 = ( bedHit.w * ( 1. - before ) ) / max( .001, valid );
				bed = mix( bed, read_waBed(waBed,waBedS, waBedUV( bedHit.xz ), 0. ).rgb, weight );
				floorPoint = mix( floorPoint, bedHit.xyz, weight );
				viaSurvey = weight * valid;
			}
		}
		let travel: f32 = length( surface - floorPoint );
		var reflected: vec3f = waColumn( waBedLight(waRays,waRaysS,waField,waFieldS,waAtlas,waAtlasS, bed, floorPoint, ( travel + path ) * pixel ), travel, .3 );
		let towardBed: f32 = smoothstep( .018, .19, -bounce.y );
		var miss: vec3f = waTone.rgb * .87;
		if ( waMedium.w > .5 ) {
			let reach: f32 = min( 5., .53 / max( .09, -bounce.y ) );
			miss += waScatter(waField,waFieldS,waNoise,waNoiseS,waRays,waRaysS, surface, bounce, reach );
		}
		var probe: f32 = .0;
		if ( ( ( waPort.y > .5 ) && ( valid < .999 ) ) && ( towardBed > .001 ) ) {
			let leg: f32 = .43 / max( .1, -bounce.y );
			let returned: vec3f = waCanopy(waEnv,waEnvS,waAirProbe,waAirProbeS, bounce, lod ) * exp( -waExtinction() * .2 );
			miss = mix( miss, waColumn( returned, leg, .3 ), towardBed );
			probe = towardBed;
		}
		reflected = mix( miss, reflected, valid * towardBed );
		wWindow = ( 1. - f ) * snellWindow;
		colour = mix( reflected, outside, wWindow );
		let resolved: f32 = ( valid * towardBed ) * ( 1. - wWindow );
		wSurvey = min( resolved, ( viaSurvey * towardBed ) * ( 1. - wWindow ) );
		wScreen = resolved - wSurvey;
		wProbe = ( ( 1. - ( valid * towardBed ) ) * probe ) * ( 1. - wWindow );
		// Floating leaves sit a few millimetres above the interface. In that
		// thin layer the original camera ray gives better parallax than the
		// distant canopy probe. Reuse the opaque hit, including its silhouette.
		if ( ( ( view.y > .0 ) && ( folded < .5 ) ) && ( chute < .001 ) ) {
			let gap: f32 = distanceToBed - path;
			let touch: f32 = 1. - smoothstep( .001, .006, gap );
			let nearAir: f32 = 1. - smoothstep( .012, .036, gap );
			let cover: f32 = max( touch, nearAir * wWindow );
			colour = mix( colour, opaque, cover );
			wWindow *= 1. - cover;
			wScreen = mix( wScreen, 1., cover );
			wSurvey *= 1. - cover;
			wProbe *= 1. - cover;
		}
		var foam: f32 = waShoreFoam(waBank,waBankS,waSheet,waSheetS,waNoise,waNoiseS,waField,waFieldS,waBubbles,waBubblesS, p, field, history, bank, streak, width, lod ).x;
		if ( folded > .5 ) {
			foam = max( foam, clamp( ( .19 * entrained ) + ( .94 * skin.x ), .0, 1. ) );
			let scatter: vec3f = waTone.rgb + ( waSky.rgb * ( .095 + ( .23 * skin.y ) ) );
			colour = mix( colour, scatter, spraySide * .63 );
		} else if ( entrained > .0 ) {
			let air: f32 = read_waNoise(waNoise,waNoiseS, ( p * .79 ) + ( vec2f( .0, .13 ) * waClock.x ), lod ).a;
			foam = max( foam, smoothstep( .15, .83, ( entrained * .69 ) + ( air * .27 ) ) );
			foam = max( foam, .77 * spraySide );
		}
		if ( mode == 13. ) {
			return vec3f( streak.r, streak.g, streak.r );
		}
		var underFilm: vec3f = waSky.rgb * ( .13 + ( .34 * field.a ) );
		if ( folded > .5 ) {
			underFilm *= .47 + ( .57 * skin.y );
		}
		colour = mix( colour, underFilm, foam * .86 );
		if ( mode == 8. ) {
			return vec3f( foam );
		}
		if ( mode == 9. ) {
			return vec3f( 1. - ( ( 1. - f ) * snellWindow ) );
		}
		if ( mode == 2. ) {
			return vec3f( .5 ) + ( .5 * n );
		}
	} else {
		let point: vec3f = eye + ( view * distanceToBed );
		let width: f32 = distanceToBed * pixel;
		if ( mode == 7. ) {
			return vec3f( .32 + ( .29 * waIrradiance(waField,waFieldS,waAtlas,waAtlasS,waRays,waRaysS, point, waMedium.x, width ) ) );
		}
		colour = waBedLight(waRays,waRaysS,waField,waFieldS,waAtlas,waAtlasS, opaque, point, width );
		if ( ( waDynamics.x > .0 ) && ( waOptions.w > .0 ) ) {
			let soil: vec2f = ( point.xz - waBounds.xy ) * waBounds.zw;
			let dust: f32 = read_waHistory(waHistory,waHistoryS, soil, 0. ).w * waMargin( soil );
			colour = mix( colour, vec3f( .21, .15, .077 ), dust * waOptions.w );
		}
	}
	if ( mode == 6. ) {
		return vec3f( path * .37 );
	}
	if ( mode == 18. ) {
		return vec3f( ( ( ( 1. - wScreen ) - wSurvey ) - wWindow ) - wProbe, ( wScreen + wSurvey ) + ( wProbe * .5 ), wWindow );
	}
	if ( mode == 19. ) {
		return waRamp( path / 1.2 );
	}
	if ( mode == 20. ) {
		// Same categorical colours as above the surface: screen green, survey
		// blue, probe magenta, sky cyan; the window shows probe or sky.
		var id: vec3f = vec3f( .0, 1., .0 );
		var best: f32 = wScreen;
		if ( wSurvey > best ) {
			best = wSurvey;
			id = vec3f( .0, .0, 1. );
		}
		if ( wProbe > best ) {
			best = wProbe;
			id = vec3f( 1., .0, 1. );
		}
		if ( wWindow > best ) {
			best = wWindow;
			id = select( vec3f( .0, 1., 1. ), vec3f( 1., .0, 1. ), waPort.y > .5 );
		}
		let rest: f32 = ( ( ( 1. - wScreen ) - wSurvey ) - wWindow ) - wProbe;
		if ( rest > best ) {
			id = vec3f( .04, .12, .14 );
		}
		return id;
	}
	var water: vec3f = ( waColumn( colour, path, towardLight ) + waScatter(waField,waFieldS,waNoise,waNoiseS,waRays,waRaysS, eye, view, path ) ) + waSuspended(waNoise,waNoiseS, eye, view, path, pixel );
	if ( ( waOptions.w > .0 ) && ( waMedium.z > .0 ) ) {
		var s: f32 = .0;
		for ( var j: i32 = 0; j < i32( waInside.w ); j = j + 1 ) {
			var hit: vec4f = waHitA;
			var lift: vec4f = waLift0;
			var bed: f32 = waSoilA.x;
			if ( j == 1 ) {
				hit = waHitB;
				lift = waLift1;
				bed = waSoilA.y;
			}
			if ( j == 2 ) {
				hit = waHitC;
				lift = waLift2;
				bed = waSoilA.z;
			}
			if ( j == 3 ) {
				hit = waHitD;
				lift = waLift3;
				bed = waSoilB.x;
			}
			if ( j == 4 ) {
				hit = waHitE;
				lift = waLift4;
				bed = waSoilB.y;
			}
			if ( j == 5 ) {
				hit = waHitF;
				lift = waLift5;
				bed = waSoilB.z;
			}
			s += waCloud(waField,waFieldS,waNoise,waNoiseS, eye, view, path, hit, lift, bed );
		}
		let dust: vec3f = vec3f( .22, .15, .077 ) * ( .58 + ( .42 * waSun.w ) );
		water = mix( water, dust, waOptions.w * ( 1. - exp( -2.2 * s ) ) );
	}
	water = waFilmAir(waNoise,waNoiseS, water, eye, view, path, pixel );
	return waAerated(waNoise,waNoiseS, water, eye, view, path, pixel );
}
fn waPondHit( start: vec3f, sight: vec3f, base: vec3f, z: f32, shape: vec4f, water: vec4f ) -> vec3f {
	if ( ( ( water.z < .5 ) || ( base.y >= water.x ) ) || ( sight.y >= -.00001 ) ) {
		return vec3f( .0 );
	}
	let travel: f32 = ( start.y - water.x ) / -sight.y;
	if ( ( travel <= .0 ) || ( travel >= z ) ) {
		return vec3f( .0 );
	}
	let at: vec3f = start + ( sight * travel );
	let e: vec2f = ( at.xz - shape.xy ) * shape.zw;
	let f: vec2f = ( base.xz - shape.xy ) * shape.zw;
	let extent: vec2f = max( abs( e ), abs( f ) );
	let bound: f32 = max( extent.x, extent.y );
	if ( bound >= 1. ) {
		return vec3f( .0 );
	}
	return vec3f( travel, water.x, bound );
}
// All hollows share one set of optical calculations. Select the first
// valid surface before tracing a reflection or evaluating the ripples.
fn waPonds(waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler, colour: vec3f, start: vec3f, sight: vec3f, view: vec3f, base: vec3f, z: f32 ) -> vec4f {
	var hit: vec3f = waPondHit( start, sight, base, z, waHollow0, waHollowLevel0 );
	if ( hit.x <= .0 ) {
		hit = waPondHit( start, sight, base, z, waHollow1, waHollowLevel1 );
	}
	if ( hit.x <= .0 ) {
		hit = waPondHit( start, sight, base, z, waHollow2, waHollowLevel2 );
	}
	if ( hit.x <= .0 ) {
		hit = waPondHit( start, sight, base, z, waHollow3, waHollowLevel3 );
	}
	if ( hit.x <= .0 ) {
		return vec4f( colour, .0 );
	}
	let travel: f32 = hit.x;
	let at: vec3f = start + ( travel * sight );
	let bound: f32 = hit.z;
	let depth: f32 = hit.y - base.y;
	let width: f32 = min( .85, ( travel * waClip.w ) / ( max( .04, -view.y ) * waLens.y ) );
	let lod: f32 = max( .0, log2( max( .001, width * 21. ) ) );
	// Sheltered: only the short wind ripples, strongly damped.
	let ripple: vec4f = waSample(waAtlas,waAtlasS, ( at.xz * 1.9 ) + ( waPhase.zw * .21 ), waBandB, waTiles.y, lod + .4 );
	var slope: vec2f = ( ripple.xy * ( .045 + ( .15 * waMotion.z ) ) ) * ( 1. - smoothstep( .02, .2, width ) );
	if ( ( waMotion.w > .001 ) && ( width < .063 ) ) {
		let drops: vec3f = waDrops(waNoise,waNoiseS, at.xz * 2.75, waClock.x * 1.83, width );
		slope += ( drops.xy * waMotion.w ) * .4;
	}
	let normal: vec3f = normalize( vec3f( -slope.x, 1., -slope.y ) );
	let mirror: vec3f = reflect( view, normal );
	let fresnel: f32 = waFresnel( clamp( dot( -view, normal ), .0, 1. ) );
	let sky: vec3f = waSkyLight(waEnv,waEnvS, mirror, min( 4., .4 + ( .85 * lod ) ) );
	let local: vec4f = waTrace(waDepth,waColour,waColourS, at, mirror, travel, hit.y );
	let reflection: vec3f = mix( sky, local.rgb, local.a );
	let down: vec3f = refract( view, normal, .7501875 );
	let path: f32 = depth / max( .3, -down.y );
	let trans: vec3f = exp( ( -waExtinction() * path ) * 1.6 );
	// Fines settle in a still hollow: a soft, slightly lighter silt floor.
	let settle: f32 = smoothstep( .004, .03, depth ) * ( .45 + ( .4 * read_waNoise(waNoise,waNoiseS, base.xz * 1.7, lod ).a ) );
	let floorColour: vec3f = mix( colour, vec3f( .16, .13, .085 ) * ( .35 + ( ( .65 * waSun.w ) * smoothstep( .0, .2, waSun.y ) ) ), settle * .55 );
	let bed: vec3f = ( ( floorColour * trans ) * .9 ) + ( ( waTone.rgb * ( 1. - exp( -path * ( waTone.a + .57 ) ) ) ) * .55 );
	let direct: f32 = clamp( ( waSun.w * smoothstep( .0, .08, waSun.y ) ) * ( 1. - ( .91 * waMotion.w ) ), .0, 1. );
	let cosine: f32 = clamp( dot( mirror, waSun.xyz ), .0, 1. );
	let spec: f32 = ( pow( cosine, 1900. ) * .72 ) + ( pow( cosine, 16000. ) * 9. );
	var lit: vec3f = mix( bed, reflection, fresnel ) + ( ( ( ( waLight.xyz * spec ) * direct ) * .6 ) * ( 1. - ( .87 * local.a ) ) );
	// The meniscus where the pond thins out on the gravel: a dark wetted
	// line with a thin bright skin of sky just inside it.
	let edge: f32 = 1. - smoothstep( .0, .0022 + ( .4 * width ), depth );
	let bend: f32 = ( ( depth - .0035 ) - ( .6 * width ) ) / ( .0018 + ( .4 * width ) );
	let skin: f32 = exp( -bend * bend );
	lit = mix( lit, colour * .55, edge * .5 ) + ( ( ( sky * .05 ) * skin ) * ( 1. - edge ) );
	let cover: f32 = smoothstep( .0, .0009 + ( .1 * width ), depth ) * ( 1. - smoothstep( .88, 1., bound ) );
	return vec4f( mix( colour, lit, cover ), cover );
}
fn waWashUV( tile: vec2f ) -> vec2f {
	return vec2f( tile.x, ( ( clamp( tile.y, .0, 1. ) * waWashState.x ) + 1. ) / ( ( 2. * waWashState.x ) + 4. ) );
}
fn waComposite(waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler,waSheetDepth:texture_depth_2d,waField:texture_2d<f32>,waFieldS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler,waBedDepth:texture_depth_2d,waBed:texture_2d<f32>,waBedS:sampler,waRays:texture_2d<f32>,waRaysS:sampler,waMirror:texture_2d<f32>,waMirrorS:sampler, uv: vec2f, wetSide: f32, crossing: f32, mode: f32 ) -> vec3f {
	let start: vec3f = waEye.xyz;
	let sight: vec3f = waView( uv );
	let view: vec3f = normalize( sight );
	let z: f32 = waDistance(waDepth, uv );
	var opaque: vec3f = read_waColour(waColour,waColourS, uv, 0. ).rgb;
	let base: vec3f = start + ( sight * z );
	if ( wetSide > .5 ) {
		var exitDistance: f32 = crossing * length( sight );
		if ( waPort.x <= 0. ) {
			exitDistance = waClip.y + 1.;
			let rise: f32 = view.y - dot( view.xz, waSection.xy );
			if ( rise > .00001 ) {
				exitDistance = max( .0, ( waMedium.x - start.y ) / rise );
			}
			if ( ( waMedium.w > .5 ) && ( waChart.x > .5 ) ) {
				var surfaceZ: f32 = read_waSheetDepth(waSheetDepth, uv );
				if ( waOpt.w > .5 ) {
					surfaceZ = 1. - surfaceZ;
				}
				exitDistance = ( length( sight ) * waClip.x ) / ( ( 1. - surfaceZ ) + ( surfaceZ * ( waClip.x / waClip.y ) ) );
			}
		}
		return waDive(waField,waFieldS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS,waNoise,waNoiseS,waBubbles,waBubblesS,waEnv,waEnvS,waAirProbe,waAirProbeS,waDepth,waColour,waColourS,waBedDepth,waBed,waBedS,waRays,waRaysS, start, view, z * length( sight ), opaque, exitDistance, mode, uv );
	}
	// A dry receiver sees declared occluders along the straight sun path.
	// Submerged receivers are lit through their refracted entry below.
	if ( ( ( waOccU0.w > .5 ) && ( z < ( waClip.y * .99 ) ) ) && ( base.y >= waEye.w ) ) {
		opaque = waShaded( opaque, waSunOpen( base, waSun.xyz, .0005, 80., ( z * waClip.w ) * 2. ) );
	}
	opaque = waWetGround(waBank,waBankS,waNoise,waNoiseS,waSheet,waSheetS,waEnv,waEnvS, opaque, base, view );
	if ( waShoreState.x > .5 ) {
		// A retained pond lies above the stream level: it is hit first and
		// hides the stream plane below its own surface.
		// A descending ray always meets the higher pond plane first.
		let pond: vec4f = waPonds(waAtlas,waAtlasS,waNoise,waNoiseS,waEnv,waEnvS,waDepth,waColour,waColourS, opaque, start, sight, view, base, z );
		if ( pond.a > .0 ) {
			return pond.rgb;
		}
	}
	let interfaceHit: vec4f = waInterface( start, sight );
	var level: f32 = waEye.w;
	if ( interfaceHit.w >= .0 ) {
		level = start.y + ( interfaceHit.x * sight.y );
	}
	var range: f32 = interfaceHit.x;
	var up: vec3f = normalize( vec3f( -interfaceHit.y, 1., -interfaceHit.z ) );
	let density: f32 = waTone.a;
	var aeration: f32 = 0.;
	var masked: f32 = 0.;
	var materialUV: f32 = 1.;
	var innerExit: f32 = .0;
	var exitTrust: f32 = .0;
	if ( waPort.x > .0 ) {
		range = crossing;
		if ( ( range >= z ) || ( range >= ( waClip.y * .995 ) ) ) {
			return waDry( opaque, mode );
		}
		level = start.y + ( range * sight.y );
	}
	if ( waMedium.w > .5 ) {
		var d: f32 = read_waSheetDepth(waSheetDepth, uv );
		if ( waOpt.w > .5 ) {
			d = 1. - d;
		}
		let sheetRange: f32 = waClip.x / ( ( 1. - d ) + ( d * ( waClip.x / waClip.y ) ) );
		if ( ( d < 1. ) && ( ( ( waMedium.w > 1.5 ) || ( waOptions.x < -.5 ) ) || ( sheetRange < range ) ) ) {
			masked = 1.;
			range = sheetRange;
			if ( range >= z ) {
				if ( waVolume.z > .5 ) {
					let gap: f32 = base.y - waEye.w;
					var wet: f32 = 1. - smoothstep( .0, .24, gap );
					if ( waWashBox.z > .0 ) {
						let tile: vec2f = ( base.xz - waWashBox.xy ) * waWashBox.zw;
						let film: vec4f = read_waBank(waBank,waBankS, waWashUV( tile ), .0 );
						wet = mix( wet, film.b, waMargin( tile ) );
					}
					let shine: vec3f = waSkyLight(waEnv,waEnvS, reflect( view, vec3f( 0., 1., 0. ) ), 2. );
					let glancing: f32 = waFresnel( clamp( -view.y, .0, 1. ) );
					return mix( opaque, mix( opaque * .51, shine, glancing * .71 ), wet );
				}
				return opaque;
			}
			level = start.y + ( range * sight.y );
			let encoded: vec4f = waReadSheet(waSheet,waSheetS, uv );
			materialUV = encoded.w;
			var oct: vec2f = ( encoded.xy * 2. ) - vec2f( 1. );
			let ny: f32 = ( 1. - abs( oct.x ) ) - abs( oct.y );
			if ( ny < 0. ) {
				oct = ( vec2f( 1. ) - abs( oct.yx ) ) * ( ( step( vec2f( 0. ), oct ) * 2. ) - 1. );
			}
			up = normalize( vec3f( oct.x, ny, oct.y ) );
			// The interpolated normal can turn away slightly before the
			// triangle at a silhouette. Flipping it then exposes a streak
			// of the dark underside of the wave against the bright horizon.
			let away: f32 = dot( up, view );
			if ( away > .0 ) {
				if ( ( ( waChart.x > 1.5 ) && ( waChart.x < 2.5 ) ) && ( away < .64 ) ) {
					up = normalize( up - ( view * away ) );
				} else {
					up = -up;
				}
			}
			aeration = encoded.z;
			if ( ( ( waChart.x > 1.5 ) && ( waChart.x < 2.5 ) ) && ( waChart.w > .5 ) ) {
				var rearRange: f32 = .0;
				if ( waChart.w > 1.5 ) {
					let rear: vec4f = read_waRays(waRays,waRaysS, uv, .0 );
					rearRange = rear.x;
					// The back intersection disappears at a tangent. Fade the
					// chord there so a silhouette cannot slice through the tube.
					exitTrust = smoothstep( .03, .38, rear.y ) * smoothstep( .75, 1., -rear.w );
				} else {
					exitTrust = 1.;
					var rearDepth: f32 = read_waBedDepth(waBedDepth, uv );
					if ( waOpt.w > .5 ) {
						rearDepth = 1. - rearDepth;
					}
					if ( rearDepth < 1. ) {
						rearRange = waClip.x / ( ( 1. - rearDepth ) + ( rearDepth * ( waClip.x / waClip.y ) ) );
					}
				}
				if ( ( rearRange > ( range + .002 ) ) && ( rearRange < z ) ) {
					innerExit = length( sight ) * ( rearRange - range );
					let rearY: f32 = start.y + ( sight.y * rearRange );
					exitTrust *= ( smoothstep( -.06, .12, min( rearY, level ) - waEye.w ) * smoothstep( .002, .045, innerExit ) ) * ( 1. - smoothstep( .38, 1.63, innerExit ) );
				} else {
					exitTrust = .0;
				}
			}
		} else if ( waMedium.w > 1.5 ) {
			return opaque;
		}
	}
	if ( ( range > waClip.y ) || ( range > ( z + .08 ) ) ) {
		return waDry( opaque, mode );
	}
	var at: vec3f = start + ( sight * range );
	var p: vec2f = at.xz;
	var width: f32 = min( .85, ( range * waClip.w ) / ( max( .04, -view.y ) * waLens.y ) );
	var lod: f32 = max( 0., log2( max( .001, width * 21. ) ) );
	let field: vec4f = waSite(waField,waFieldS, p );
	var flow: vec2f = field.xy;
	if ( ( interfaceHit.w >= .0 ) && ( ( masked < .5 ) || ( waChart.x < 1.5 ) ) ) {
		if ( interfaceHit.w < .5 ) {
			flow += waCurrent0.xy;
		} else if ( interfaceHit.w < 1.5 ) {
			flow += waCurrent1.xy;
		} else if ( interfaceHit.w < 2.5 ) {
			flow += waCurrent2.xy;
		} else {
			flow += waCurrent3.xy;
		}
	}
	let speed: f32 = length( flow );
	let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
	let wind: f32 = weather.x;
	let rain: f32 = weather.z;
	let t: f32 = waClock.x;
	var curtain: f32 = .0;
	var curtainCover: f32 = 1.;
	var poolFilm: f32 = .0;
	var curl: f32 = .0;
	var beach: f32 = .0;
	var parcels: vec4f = vec4f( .0 );
	var travel: f32 = .0;
	var materialPoint: vec2f = p;
	if ( ( masked > .5 ) && ( waChart.x > .5 ) ) {
		// On a falling jet this coordinate is the time since launch. On
		// a breaker it is the unrolled station along the folded face.
		if ( waChart.x < 1.5 ) {
			travel = ( materialUV - .15 ) / .62;
			if ( materialUV < .65 ) {
				curtainCover = min( 1., aeration / .37 );
				aeration = max( .0, ( aeration - .37 ) / .63 );
				curtain = smoothstep( -.04, .134, travel );
				materialPoint = mix( p, vec2f( p.x, ( 1.92 * travel ) - .20 ), smoothstep( -.16, .0, travel ) );
			} else {
				poolFilm = 1.;
			}
		} else if ( waChart.x < 2.5 ) {
			curl = 1.;
			materialPoint = vec2f( p.x, select( ( materialUV * 10. ) - 7., materialUV, waChart.w > 1.5 ) );
			if ( waWashBox.z > .0 ) {
				let tile: vec2f = ( p - waWashBox.xy ) * waWashBox.zw;
				beach = waMargin( tile ) * smoothstep( .0, .12, tile.y );
				let st: vec2f = waWashUV( tile );
				flow = vec2f( flow.x, mix( flow.y, read_waBank(waBank,waBankS, st, .0 ).a * .23, beach ) );
				parcels = read_waBank(waBank,waBankS, st + vec2f( .0, .5 ), .0 );
			}
		}
		let projected: f32 = ( range * waClip.w ) / ( max( .18, abs( dot( up, view ) ) ) * waLens.y );
		width = mix( width, projected, max( curtain, curl ) );
		lod = max( .0, log2( max( .001, width * 21. ) ) );
	}
	let drift: vec2f = waPhase.zw;
	var calm: f32 = .0;
	if ( waPort.x > .0 ) {
		calm = 1. - smoothstep( .045, .65, abs( view.y ) );
	}
	// Integrate unresolved slopes before they can fling the reflected
	// direction between opposite sides of a tree against a bright sky.
	var shortLod: f32 = lod;
	if ( waPort.x > .0 ) {
		shortLod = max( lod, .14 + ( .39 * calm ) );
	}
	var swell: vec4f = waWindBand(waAtlas,waAtlasS, materialPoint - drift, waBandA, waTiles.x, max( .04 * calm, lod - 1.8 ), waTurnA );
	var ripple: vec4f = waMoving(waAtlas,waAtlasS, materialPoint, flow, shortLod );
	var arcCover: f32 = .0;
	if ( curl > .5 ) {
		arcCover = max( 1. - smoothstep( .37, .95, abs( up.y ) ), smoothstep( .12, .48, at.y - waEye.w ) ) * ( 1. - beach );
		swell = mix( waSample(waAtlas,waAtlasS, p - drift, waBandA, waTiles.x, max( .0, lod - 1.8 ) ), swell, arcCover );
		ripple = mix( waMoving(waAtlas,waAtlasS, p, flow, shortLod ), ripple, arcCover );
	}
	// The straight ray can cross the horizon halfway up an overturned
	// face. Its sky depth is not a shore. Let waves attenuate only where
	// the actual sheet approaches solid geometry.
	var clearance: f32 = level - base.y;
	if ( curl > .5 ) {
		clearance = max( clearance, ( z - range ) * .23 );
	}
	var shore: f32 = smoothstep( .0, .13, clearance );
	var history: vec4f = vec4f( 0. );
	var response: vec2f = vec2f( 0. );
	let hUV: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let available: f32 = waMargin( hUV );
	if ( ( waDynamics.x > .0 ) && ( available > .0 ) ) {
		history = read_waHistory(waHistory,waHistoryS, hUV, 0. ) * available;
		let dx: vec2f = vec2f( waDynamics.x, .0 );
		let dz: vec2f = vec2f( .0, waDynamics.y );
		let ax: f32 = read_waHistory(waHistory,waHistoryS, hUV + dx, 0. ).x - read_waHistory(waHistory,waHistoryS, hUV - dx, 0. ).x;
		let az: f32 = read_waHistory(waHistory,waHistoryS, hUV + dz, 0. ).x - read_waHistory(waHistory,waHistoryS, hUV - dz, 0. ).x;
		response = ( vec2f( ax, az ) * waDynamics.zw ) * ( .5 * available );
	}
	var hullRest: f32 = .0;
	if ( ( waTouch.x > .5 ) && ( ( ( waPort.x <= .0 ) || ( mode == 1. ) ) || ( mode == 17. ) ) ) {
		hullRest = wcRest( p );
	}
	let height: f32 = ( history.x + hullRest ) + ( ( ( ( swell.z * ( .00032 + ( .00038 * wind ) ) ) + ( ripple.z * .00012 ) ) * waOpt.y ) * shore );
	let shift: f32 = clamp( height / min( -.012, dot( sight, up ) ), -.32, .32 );
	if ( waPort.x <= .0 ) {
		range += shift * ( 1. - masked );
	}
	at = start + ( sight * range );
	var raw: f32 = at.y - base.y;
	if ( waPort.x > .0 ) {
		let wall: f32 = smoothstep( .02, .24, z - range );
		raw = max( raw, ( .23 * wall ) * ( 1. - smoothstep( .0, .24, -view.y ) ) );
		shore = smoothstep( .0, .13, raw );
	}
	if ( masked > .5 ) {
		raw = max( raw, ( z - range ) * .23 );
	}
	if ( raw < -.008 ) {
		return waDry( opaque, mode );
	}
	p = at.xz;
	let broken: f32 = max( aeration, smoothstep( .22, 1.14, speed ) );
	let agitation: f32 = ( weather.y + ( rain * .34 ) ) + ( .47 * broken );
	var slope: vec2f = ( swell.xy * ( .26 + ( .57 * wind ) ) ) + ( ripple.xy * ( .49 + ( .76 * agitation ) ) );
	if ( waPort.x > .0 ) {
		slope = mix( slope, ( swell.xy * ( .255 + ( .36 * wind ) ) ) + ( ripple.xy * ( .42 + ( .41 * agitation ) ) ), .5 + ( .47 * calm ) );
	}
	var microLod: f32 = max( .0, log2( max( .001, width * 83. ) ) );
	if ( curl > .5 ) {
		microLod = max( microLod, .54 );
	}
	if ( waPort.x > .0 ) {
		microLod = max( microLod, .4 + ( calm * .58 ) );
	}
	var fine: vec4f = vec4f( 0. );
	if ( waTiles.z > 0. ) {
		fine = waSample(waAtlas,waAtlasS, ( materialPoint + ( drift * .13 ) ) + waGrain.xy, waBandC, waTiles.z, microLod );
	} else {
		fine = waSample(waAtlas,waAtlasS, ( ( materialPoint * 2.83 ) + ( drift * .96 ) ) + waGrain.zw, waBandB, waTiles.y, lod + .72 );
	}
	var fineGain: f32 = .125 + ( .24 * agitation );
	if ( waPort.x > .0 ) {
		fineGain *= .72 - ( .33 * calm );
	}
	slope += fine.xy * ( fineGain * ( 1. - smoothstep( .013, .083, width ) ) );
	if ( waFetch.z > .0 ) {
		slope *= .31 + ( .83 * smoothstep( .0, 1.08, weather.y + ( .28 * rain ) ) );
	}
	if ( curl > .5 ) {
		let ridge: f32 = read_waNoise(waNoise,waNoiseS, materialPoint * vec2f( 1.05, .74 ), lod + .29 ).a;
		let fold: f32 = read_waNoise(waNoise,waNoiseS, vec2f( materialPoint.y + ( .38 * materialPoint.x ), -materialPoint.x ) * 1.28, lod + .34 ).a;
		slope = ( slope * ( 1.15 + ( .19 * aeration ) ) ) + ( ( vec2f( ridge - .5, fold - .5 ) * ( .105 + ( .29 * aeration ) ) ) * arcCover );
	}
	var rainRim: f32 = 0.;
	let falling: f32 = curtain;
	let chute: vec2f = vec2f( p.x, travel - waChart.y );
	var veilNoise: f32 = 0.;
	var atomized: f32 = .0;
	var strands: f32 = .0;
	if ( falling > .001 ) {
		let tongue: f32 = read_waNoise(waNoise,waNoiseS, chute * vec2f( .61, .44 ), lod ).a - .5;
		let slip: vec2f = chute + vec2f( .13 * tongue, ( .082 * tongue ) + ( .024 * ripple.x ) );
		let fibre: f32 = read_waNoise(waNoise,waNoiseS, slip * vec2f( 2.74, .94 ), lod + .3 ).a;
		let tear: f32 = read_waNoise(waNoise,waNoiseS, vec2f( ( .84 * slip.x ) + ( .29 * slip.y ), slip.y - ( .21 * slip.x ) ) * 2.12, lod + .24 ).a;
		veilNoise = clamp( ( ( .24 * tongue ) + ( .66 * fibre ) ) + ( .34 * tear ), .0, 1. );
		strands = read_waNoise(waNoise,waNoiseS, slip * vec2f( 6.6, 2.1 ), lod + .78 ).a;
		let breaks: f32 = smoothstep( .22, .79, ( ( ( .43 * fibre ) + ( .37 * tear ) ) + ( .32 * strands ) ) + ( .23 * tongue ) );
		curtainCover = smoothstep( .02, .94, curtainCover + ( ( ( ( breaks - .57 ) * 4. ) * curtainCover ) * ( 1. - curtainCover ) ) );
		atomized = smoothstep( .26, 1.02, ( ( ( ( .52 * aeration ) + ( .38 * veilNoise ) ) + ( .22 * tear ) ) + ( .21 * tongue ) ) + ( .19 * ( strands - .44 ) ) );
		slope = mix( slope, vec2f( ( .42 * ( fibre - .5 ) ) + ( .22 * tongue ), .19 * ( tear - .5 ) ) + ( ripple.xy * .24 ), falling );
	}
	if ( ( width < .063 ) && ( ( rain > .001 ) || ( waMedium.z > .5 ) ) ) {
		var rings: vec2f = ( waPulse( p, waHitA, width ) + waPulse( p, waHitB, width ) ) + waPulse( p, waHitC, width );
		rings += ( waPulse( p, waHitD, width ) + waPulse( p, waHitE, width ) ) + waPulse( p, waHitF, width );
		if ( waDynamics.x > 0. ) {
			rings *= 1. - ( .32 * available );
		}
		if ( rain > .001 ) {
			var wet: vec3f = waDrops(waNoise,waNoiseS, p * 2.75, t * 1.83, width );
			wet += waDrops(waNoise,waNoiseS, vec2f( ( .6 * p.x ) + ( .8 * p.y ), ( .8 * p.x ) - ( .6 * p.y ) ) * 4.7, t * 2.24, width );
			rings += ( wet.xy * rain ) * .52;
			rainRim = wet.z * rain;
		}
		slope += rings;
	}
	slope += response;
	var hull: vec4f = vec4f( .0 );
	if ( waTouch.x > .5 ) {
		hull = waHullResponse( p, width );
	}
	slope += hull.xy;
	let cap: f32 = 1. - smoothstep( .023, .38, width );
	slope *= mix( .32, 1., cap ) * mix( .21, 1., shore );
	let bank: vec4f = waBeach(waBank,waBankS, p );
	slope *= mix( .48, 1., smoothstep( .0, .32, bank.x ) );
	let foamPixel: f32 = min( width, ( range * waClip.w ) * 3.1 );
	var streak: vec2f = waTraces(waSheet,waSheetS, p, foamPixel );
	slope += waContactSlope(waField,waFieldS, p, bank, width, field, streak );
	let rimAir: f32 = hull.z * smoothstep( -.005, .014, raw );
	streak = max( streak, vec2f( .87, .64 ) * rimAir );
	var wrinkle: vec3f = vec3f( slope.x, 0., slope.y );
	if ( ( waChart.x > .5 ) && ( masked > .5 ) ) {
		let along: vec3f = normalize( vec3f( .00001, -up.z, up.y ) );
		let across: vec3f = cross( up, along );
		wrinkle = ( across * slope.x ) + ( along * slope.y );
	}
	let normal: vec3f = normalize( up - ( wrinkle * waOpt.y ) );
	let mirror: vec3f = reflect( view, normal );
	let face: f32 = clamp( dot( -view, normal ), .0, 1. );
	let down: vec3f = refract( view, normal, .7501875 );
	// Metric search for the refracted receiver on the opaque layer. Where it
	// fails, the offset is withdrawn to the pixel's own submerged point;
	// positions are never interpolated towards a dry foreground.
	var depth: f32 = clamp( raw, .0, 7. );
	if ( exitTrust > .0 ) {
		depth = mix( depth, min( depth, innerExit * max( .37, -down.y ) ), exitTrust );
	}
	var path: f32 = depth / max( .37, -down.y );
	let seen: vec4f = waRefract(waDepth, at, down, level, path, range - z );
	var bent: vec2f = seen.xy;
	var trust: f32 = seen.w * smoothstep( .0, .052, raw );
	var receiver: vec3f = base;
	var hitDepth: f32 = depth;
	var extent: f32 = .0;
	if ( seen.w > .0 ) {
		let hit: vec3f = start + ( waView( bent ) * seen.z );
		receiver = mix( base, hit, smoothstep( .0, .35, seen.w ) );
		hitDepth = at.y - hit.y;
		extent = length( bent - uv );
	} else {
		bent = uv;
	}
	// A refracted screen sample on the far side of the silhouette can
	// jump between the rock face and the gravel. Reject that colour
	// according to its world distance from the transmitted ray.
	var contactZone: f32 = .0;
	if ( ( waBankBounds.z > .0 ) && ( bank.x < .49 ) ) {
		contactZone = 1. - smoothstep( .07, .49, abs( bank.x ) );
		let miss: f32 = length( ( receiver - at ) - ( down * ( hitDepth / max( .37, -down.y ) ) ) );
		let feasible: f32 = 1. - smoothstep( .021 + ( .029 * path ), .078 + ( .19 * path ), miss );
		trust *= mix( 1., feasible, contactZone * smoothstep( .04, .16, abs( view.y ) ) );
	}
	var bed: vec3f = mix( opaque, read_waColour(waColour,waColourS, bent, 0. ).rgb, trust );
	depth = mix( depth, hitDepth, trust );
	path = depth / max( .37, -down.y );
	// The search validates its receiver, so a long screen offset stays usable.
	var lightingTrust: f32 = trust * ( 1. - smoothstep( .45, .6, extent ) );
	var viaSurvey: f32 = .0;
	// A lower pool can use the bed survey below the sill. The free nappe
	// and its elevated approach see the exposed ledge instead.
	let suspended: bool = ( ( ( masked > .5 ) && ( waChart.x > .5 ) ) && ( waChart.x < 1.5 ) ) && ( poolFilm < .5 );
	if ( ( ( ( waVolume.x > .0 ) && ( lightingTrust < .999 ) ) && ( depth < 3.6 ) ) && !suspended ) {
		var survey: vec4f;
		if ( poolFilm > .5 ) {
			survey = waPoolHit(waBedDepth, at, down );
		} else {
			survey = waBedHit(waBedDepth, at, down, path );
		}
		var blend: f32 = survey.w * ( 1. - lightingTrust );
		// The bed survey predates moving contacts. Where a refracted ray can
		// reach an immersed hull, keep the colour the camera actually saw.
		if ( waTouch.x > .5 ) {
			blend *= 1. - wcCover( at.xz, down );
		}
		blend *= mix( 1., smoothstep( .013, .083, raw ), contactZone );
		if ( blend > .0 ) {
			bed = mix( bed, read_waBed(waBed,waBedS, waBedUV( survey.xz ), 0. ).rgb, blend );
			depth = mix( depth, at.y - survey.y, blend );
			path = depth / max( .37, -down.y );
			if ( blend > .5 ) {
				receiver = survey.xyz;
				hitDepth = at.y - survey.y;
			}
			lightingTrust = max( lightingTrust, blend );
			viaSurvey = blend;
		}
	}
	var floorLight: f32 = lightingTrust;
	if ( ( ( ( waReservoirDepth.x > .0 ) && ( interfaceHit.w >= .0 ) ) && ( lightingTrust < .999 ) ) && !suspended ) {
		var floorHit: vec4f = vec4f( .0 );
		if ( interfaceHit.w < .5 ) {
			floorHit = waFloorHit( at, down, base, waBox0, waPlane0, waCurrent0, waReservoirDepth.x );
		} else if ( interfaceHit.w < 1.5 ) {
			floorHit = waFloorHit( at, down, base, waBox1, waPlane1, waCurrent1, waReservoirDepth.y );
		} else if ( interfaceHit.w < 2.5 ) {
			floorHit = waFloorHit( at, down, base, waBox2, waPlane2, waCurrent2, waReservoirDepth.z );
		} else {
			floorHit = waFloorHit( at, down, base, waBox3, waPlane3, waCurrent3, waReservoirDepth.w );
		}
		let fill: f32 = floorHit.w * ( 1. - lightingTrust );
		receiver = mix( receiver, floorHit.xyz, fill );
		path = mix( path, length( floorHit.xyz - at ), fill );
		floorLight += fill;
	}
	// Occluders shade the glint and the sunlit upper water column here.
	var openAt: f32 = 1.;
	if ( waOccU0.w > .5 ) {
		openAt = waSunOpen( at, waSun.xyz, .0005, 80., width );
	}
	let direct: f32 = ( clamp( ( ( waSun.w * field.a ) * smoothstep( .0, .08, waSun.y ) ) * ( 1. - ( .91 * rain ) ), .0, 1. ) * openAt ) * weather.w;
	var lightLevel: f32 = level;
	if ( waPort.x > .0 ) {
		lightLevel = waEye.w;
	}
	let footprint: f32 = min( width, ( ( range + path ) * waClip.w ) * 1.6 );
	// Sunlight is traced back from the actual receiver to its own entry.
	// Visibility, caustics and the extinction of both legs share that point.
	let entry: vec2f = waEntry(waRays,waRaysS, receiver, lightLevel );
	let open: f32 = waSunReachAt( receiver, entry, lightLevel, footprint );
	let focus: f32 = ( ( waIrradianceAt(waField,waFieldS,waAtlas,waAtlasS,waRays,waRaysS, receiver, entry, lightLevel, footprint ) * floorLight ) * cap ) * open;
	let loss: vec3f = waExtinction();
	let trans: vec3f = exp( -loss * path ) * waLightLeg( receiver, entry, lightLevel, open, focus );
	let veil: vec3f = ( waTone.rgb * ( .43 + ( ( .64 * field.a ) * openAt ) ) ) * ( 1. - exp( -path * ( density + .57 ) ) );
	var inside: vec3f = ( bed * trans ) + veil;
	if ( curl > .5 ) {
		// At the lip, the straight-ahead background can be tens of metres
		// away in air. Fade that fallback into scattered light as the trace
		// leaves valid seabed pixels. Keep real refractions at full weight.
		let elevated: f32 = smoothstep( .018, .28, at.y - waEye.w );
		let horizonMiss: f32 = ( 1. - lightingTrust ) * smoothstep( .72, 2.4, z - range );
		let throughAir: f32 = horizonMiss * elevated;
		let fill: vec3f = waTone.rgb * ( .82 + ( ( .53 * openAt ) * field.a ) );
		inside = mix( inside, fill, throughAir );
	}
	if ( ( waPlume.w > .001 ) && ( falling < .1 ) ) {
		inside = waAerated(waNoise,waNoiseS, inside, at, down, path, waClip.w / max( .001, waLens.y ) );
	}
	if ( exitTrust > .0 ) {
		// A plunging tip can end in air before reaching the seabed. Integrate
		// extinction to that exit and light the thin sheet from behind.
		let thickness: f32 = innerExit * max( .24, abs( dot( up, view ) ) );
		let through: vec3f = exp( -loss * thickness );
		let skylit: vec3f = waSky.rgb * ( .18 + ( .32 * max( .0, dot( -up, waSun.xyz ) ) ) );
		let glass: vec3f = ( through * mix( skylit, waTone.rgb, .51 ) ) + ( ( vec3f( 1. ) - through ) * waTone.rgb );
		inside = mix( inside, glass, ( .82 * exitTrust ) * ( 1. - smoothstep( .25, 1.8, thickness ) ) );
		path = mix( path, min( path, innerExit ), exitTrust );
	}
	var silt: f32 = 0.;
	if ( ( waOptions.w > 0. ) && ( waMedium.z > 0. ) ) {
		let soil: vec2f = mix( base.xz, receiver.xz, trust );
		let grit: f32 = read_waNoise(waNoise,waNoiseS, ( soil * .59 ) - ( flow * .02 ), lod ).a;
		let dust: f32 = waBedDust( soil, flow );
		silt = ( 1. - exp( -dust * ( .84 + ( 2.6 * grit ) ) ) ) * waOptions.w;
		inside = mix( inside, vec3f( .22, .15, .074 ) * ( .43 + ( .69 * direct ) ), silt );
	}
	let fresnel: f32 = waFresnel( face );
	var sky: vec3f = waSkyLight(waEnv,waEnvS, mirror, min( 4., ( .27 + ( .85 * lod ) ) + ( .2 * wind ) ) );
	let reflectLod: f32 = ( .31 + ( .76 * calm ) ) + ( .49 * lod );
	let nearby: f32 = select( 1., smoothstep( .075, .21, start.y - waEye.w ), waPort.y > .5 );
	var probeShare: f32 = .0;
	var localShare: f32 = .0;
	if ( waPort.y > .5 ) {
		let aerial: vec3f = normalize( vec3f( mirror.x, .5 * ( mirror.y + sqrt( ( mirror.y * mirror.y ) + .00081 ) ), mirror.z ) );
		probeShare = 1. - smoothstep( .13, .41, abs( start.y - waEye.w ) );
		sky = mix( sky, waCanopy(waEnv,waEnvS,waAirProbe,waAirProbeS, aerial, reflectLod ), probeShare );
	}
	var reflection: vec3f = sky;
	var occlusion: f32 = 0.;
	if ( waOptions.z > .5 ) {
		// Project the specular ray into the reflected camera. Estimate a
		// shorter lever arm beside nearby banks than on the open lake.
		let mirrorLength: f32 = min( 16., ( .62 + ( .52 * range ) ) / max( .23, mirror.y ) );
		var destination: vec3f = at + ( mirror * mirrorLength );
		destination = vec3f( destination.x, ( 2. * waEye.w ) - destination.y, destination.z );
		let q: vec2f = waProject( destination );
		var cover: f32 = waMargin( q ) * smoothstep( -.13, .027, mirror.y );
		cover *= nearby;
		// A reflected camera clipped at mean level cannot see through the
		// next crest. Resolve grazing rays against the filtered sky instead
		// of flashing a row of exposed seabed across the horizon.
		if ( curl > .5 ) {
			cover *= smoothstep( .012, .148, mirror.y ) * ( 1. - smoothstep( 12., 38., range ) );
		}
		var levelOfDetail: f32 = .0;
		if ( ( waFilter.w > .0 ) && ( ( waPort.x > .0 ) || ( curl > .5 ) ) ) {
			levelOfDetail = clamp( reflectLod + ( .58 * log2( waFilter.w / 395. ) ), .97, 4.2 );
		}
		let shoreLight: vec3f = read_waMirror(waMirror,waMirrorS, vec2f( q.x, 1. - q.y ), levelOfDetail ).rgb;
		reflection = mix( sky, shoreLight, cover );
		occlusion = cover * ( 1. - smoothstep( .04, .37, dot( shoreLight, vec3f( .25, .65, .1 ) ) ) );
		localShare = cover;
	} else if ( nearby > .0 ) {
		let local: vec4f = waTrace(waDepth,waColour,waColourS, at, mirror, range, level );
		let weight: f32 = local.a * nearby;
		reflection = mix( sky, local.rgb, weight );
		occlusion = weight;
		localShare = weight;
	}
	let cosine: f32 = clamp( dot( mirror, waSun.xyz ), .0, 1. );
	// Convolve bright highlights with the angular footprint. Preserve
	// integrated energy when broadening subpixel sun glints.
	var variance: f32 = .0;
	if ( ( waPort.x > .0 ) || ( curl > .5 ) ) {
		variance = ( .000025 + ( .000046 * calm ) ) + ( .00039 * smoothstep( .006, .091, width ) );
	}
	let broad: f32 = 910. / ( .45 + agitation );
	let sharp: f32 = 6700. / ( .38 + agitation );
	let aWidth: f32 = 1. / ( 1. + ( broad * variance ) );
	let bWidth: f32 = 1. / ( 1. + ( sharp * variance ) );
	let spec: f32 = ( pow( cosine, broad * aWidth ) * ( .72 * aWidth ) ) + ( pow( cosine, sharp * bWidth ) * ( 9. * bWidth ) );
	var lit: vec3f = mix( inside, reflection, fresnel );
	if ( curl > .5 ) {
		// Rays reflected down by an overturned sheet see the inner face and
		// the pool. Occluded light is strongest inside the hollow.
		let back: f32 = smoothstep( .035, .34, at.y - waEye.w ) * ( 1. - smoothstep( .0, .69, normal.y ) );
		let lower: f32 = 1. - smoothstep( -.47, .015, mirror.y );
		let shaded: vec3f = ( inside * ( 1. - ( .33 * back ) ) ) + ( waTone.rgb * ( .056 + ( .19 * max( .0, dot( -normal, waSun.xyz ) ) ) ) );
		let underside: vec3f = mix( waTone.rgb * .49, inside, .49 ) * ( 1. - ( .51 * back ) );
		lit = mix( shaded, mix( reflection, underside, lower ), fresnel );
	}
	lit += ( ( ( waLight.xyz * spec ) * direct ) * ( .58 + ( .33 * agitation ) ) ) * ( 1. - ( .87 * occlusion ) );
	if ( ( waDynamics.x > .0 ) && ( waOptions.w > 0. ) ) {
		let sampleUV: vec2f = ( receiver.xz - waBounds.xy ) * waBounds.zw;
		let cloud: f32 = ( read_waHistory(waHistory,waHistoryS, sampleUV, 0. ).w * waMargin( sampleUV ) ) * waOptions.w;
		lit = mix( lit, vec3f( .21, .135, .062 ) * ( .5 + ( .75 * direct ) ), cloud * ( 1. - fresnel ) );
		silt = max( cloud, silt );
	}
	lit = mix( lit, ( waSky.rgb * .43 ) + ( reflection * .48 ), clamp( rainRim * .26, .0, .41 ) * shore );
	if ( falling > .0 ) {
		let stream: vec3f = mix( waTone.rgb * ( .69 + atomized ), reflection, .095 + ( .14 * veilNoise ) );
		let behind: vec3f = read_waColour(waColour,waColourS, bent, 0. ).rgb;
		let voidSide: f32 = 1. - smoothstep( .42, .93, abs( up.y ) );
		let gauge: f32 = mix( .32, .68, voidSide );
		// At grazing angles a stream sees the dark, turbulent underside
		// of its own lip. The background horizon must not cut through it.
		let thin: vec3f = mix( behind * vec3f( .62, .85, .85 ), stream, min( 1., gauge + ( .43 * aeration ) ) );
		let flash: f32 = smoothstep( .39, .89, ( ( .54 * strands ) + ( .38 * veilNoise ) ) + ( .36 * atomized ) );
		lit = mix( lit, thin + ( waSky.rgb * ( .023 + ( .32 * flash ) ) ), falling * .87 );
	}
	var white: f32 = min( 1., max( aeration, max( field.b * .83, history.z * ( .66 + ( .75 * smoothstep( .03, .38, field.b ) ) ) ) ) );
	if ( ( waChart.x > .5 ) && ( masked > .5 ) ) {
		white = aeration;
	}
	if ( ( waDrift.x > .0 ) || ( waDrift.z > .5 ) ) {
		white = history.z * smoothstep( .35, .91, history.z );
	}
	var foam: f32 = 0.;
	if ( ( white > .003 ) && ( curl < .5 ) ) {
		// Three drifting samples whose weights keep a constant sum and energy.
		// With two, both are stretched halfway through every change and the
		// thresholds below turn that into a pulse of the whole tongue. Each
		// pass reads a fresh piece of the pattern, or the foam plays a loop.
		let at: vec3f = vec3f( waClock.y ) + vec3f( .0, .33333333, .66666667 );
		let turn: vec3f = floor( at );
		let age: vec3f = at - turn;
		let id: vec3f = ( 3. * ( turn - ( 128. * floor( turn / 128. ) ) ) ) + vec3f( .0, 1., 2. );
		let share: vec3f = ( vec3f( 1. ) - cos( 6.2831853 * age ) ) * .33333333;
		let still: f32 = exp( -8. * dot( flow, flow ) );
		let warp: vec2f = materialPoint + ( vec2f( ripple.x, ripple.y ) * .13 );
		let first: vec2f = ( warp - ( flow * ( ( age.x - .5 ) * .81 ) ) ) + ( ( 1. - still ) * ( fract( id.x * vec2f( .7548777, .5698403 ) ) - vec2f( .5 ) ) );
		let second: vec2f = ( warp - ( flow * ( ( age.y - .5 ) * .81 ) ) ) + ( ( 1. - still ) * ( fract( id.y * vec2f( .7548777, .5698403 ) ) - vec2f( .5 ) ) );
		let third: vec2f = ( warp - ( flow * ( ( age.z - .5 ) * .81 ) ) ) + ( ( 1. - still ) * ( fract( id.z * vec2f( .7548777, .5698403 ) ) - vec2f( .5 ) ) );
		let gain: vec2f = inverseSqrt( vec2f( .5 ) + ( ( .5 * still ) * exp( -length( flow ) * vec2f( 3.4, 14.3 ) ) ) );
		var clump: f32 = dot( share, vec3f( read_waNoise(waNoise,waNoiseS, first * .57, lod ).a, read_waNoise(waNoise,waNoiseS, second * .57, lod ).a, read_waNoise(waNoise,waNoiseS, third * .57, lod ).a ) );
		var bubbles: f32 = dot( share, vec3f( read_waNoise(waNoise,waNoiseS, first * 2.4, lod + 1. ).a, read_waNoise(waNoise,waNoiseS, second * 2.4, lod + 1. ).a, read_waNoise(waNoise,waNoiseS, third * 2.4, lod + 1. ).a ) );
		clump = .493 + ( gain.x * ( clump - .493 ) );
		bubbles = .493 + ( gain.y * ( bubbles - .493 ) );
		let crest: f32 = clamp( .5 + ( .011 * ripple.z ), .0, 1. );
		foam = smoothstep( .56, .94, ( ( ( white * .56 ) + ( clump * .37 ) ) + ( bubbles * .29 ) ) + ( crest * .12 ) ) * min( 1., white * 3.4 );
		if ( falling > .0 ) {
			foam = mix( foam, atomized * min( 1., white * 2.9 ), falling );
		}
		if ( waVolume.z > .5 ) {
			foam = max( foam, smoothstep( .35, .91, ( ( white * .61 ) + ( clump * .3 ) ) + ( bubbles * .26 ) ) * .8 );
		}
		foam *= smoothstep( .0, .026, raw ) * ( .57 + ( .43 * bubbles ) );
		foam = max( foam, ( smoothstep( .57, 1., aeration ) * ( .41 + ( .49 * bubbles ) ) ) * ( 1. - falling ) );
		foam *= waChart.z;
		var milky: vec3f = ( waSky.rgb * ( ( .13 + ( .21 * bubbles ) ) + ( .13 * falling ) ) ) + ( waLight.xyz * ( .09 + ( .62 * direct ) ) );
		if ( ( waChart.x > .5 ) && ( waChart.x < 1.5 ) ) {
			let churn: f32 = poolFilm * white;
			lit = mix( lit, ( waTone.rgb * 1.38 ) + ( waSky.rgb * ( .072 + ( .21 * clump ) ) ), churn * .78 );
			foam = max( foam, ( waChart.z * churn ) * smoothstep( .29, .64, ( ( .41 * bubbles ) + ( .38 * clump ) ) + ( .29 * white ) ) );
			milky = mix( milky, ( waSky.rgb * ( .24 + ( .29 * veilNoise ) ) ) + ( waLight.xyz * ( .12 + ( .35 * atomized ) ) ), falling );
			milky *= ( .66 + ( .23 * bubbles ) ) + ( .19 * strands );
		}
		lit = mix( lit, milky, foam );
	}
	if ( ( white > .003 ) && ( curl > .5 ) ) {
		let a: f32 = fract( waClock.y );
		let b: f32 = fract( a + .5 );
		// Blend complete sheets at the boundary. Interpolating a metre of
		// parcel drift into a 40 cm strip can invert the material gradient.
		let steep: f32 = 1. - smoothstep( .26, .9, abs( up.y ) );
		var film: vec4f = vec4f( .0 );
		if ( beach < 1. ) {
			let crown: f32 = max( arcCover, steep );
			if ( crown < 1. ) {
				let turn: f32 = floor( waClock.y );
				let later: f32 = floor( waClock.y + .5 );
				let fresh: vec2f = 3. * fract( turn * vec2f( .7548777, .5698403 ) );
				let shift: vec2f = vec2f( .717, 1.212 ) + ( 3. * fract( later * vec2f( .5698403, .7548777 ) ) );
				let oldA: vec4f = waRollFilm(waNoise,waNoiseS,waBubbles,waBubblesS, ( p - ( flow * ( ( a - .5 ) * .81 ) ) ) + fresh, white, width );
				let oldB: vec4f = waRollFilm(waNoise,waNoiseS,waBubbles,waBubblesS, ( p - ( flow * ( ( b - .5 ) * .81 ) ) ) + shift, white, width );
				film = mix( oldA, oldB, abs( ( 2. * a ) - 1. ) );
			}
			if ( crown > .0 ) {
				film = mix( film, waRollFilm(waNoise,waNoiseS,waBubbles,waBubblesS, materialPoint, white, width ), crown );
			}
		}
		if ( beach > .0 ) {
			var raft: vec4f = waRollPair(waNoise,waNoiseS,waBubbles,waBubblesS, p + parcels.xy, ( p + parcels.zw ) + vec2f( .717, 1.212 ), waWashState.y, white, width );
			if ( steep > .0 ) {
				let lip: vec2f = vec2f( p.x, ( .27 * p.y ) - ( at.y - waEye.w ) );
				raft = mix( raft, waRollFilm(waNoise,waNoiseS,waBubbles,waBubblesS, lip, white, width ), steep );
			}
			film = mix( film, raft, beach );
		}
		foam = clamp( ( waChart.z * film.x ) * smoothstep( .0, .013, raw ), .0, 1. );
		let faceLight: f32 = clamp( .39 + ( .61 * dot( normal, waSun.xyz ) ), .0, 1. );
		let milk: vec3f = ( ( waSky.rgb * ( .25 + ( .16 * film.w ) ) ) + ( ( waLight.xyz * ( .13 + ( .61 * faceLight ) ) ) * direct ) ) * film.y;
		let emulsion: vec3f = ( waTone.rgb * 1.14 ) + ( vec3f( .039, .1, .11 ) * ( .46 + film.z ) );
		lit = mix( lit, emulsion, ( white * .41 ) * waChart.z );
		lit = mix( lit, milk, foam );
	}
	let froth: vec3f = waShoreFoam(waBank,waBankS,waSheet,waSheetS,waNoise,waNoiseS,waField,waFieldS,waBubbles,waBubblesS, p, field, history, bank, streak, foamPixel, lod );
	lit *= 1. - ( ( .25 * hull.w ) * ( 1. - fresnel ) );
	let shelf: f32 = froth.x;
	var bubbles: vec3f = ( waSky.rgb * ( .17 + ( .083 * field.a ) ) ) + ( waLight.xyz * ( .048 + ( .34 * direct ) ) );
	bubbles *= ( ( .64 + ( .26 * froth.y ) ) + ( .18 * shelf ) ) + ( .17 * shore );
	// The broken film shades the bright gravel through the water.
	// Leave the sky reflection and clear gaps between filaments legible.
	if ( ( waDrift.w > .5 ) && ( streak.y > .006 ) ) {
		let shade: f32 = ( streak.y * ( .15 + ( .28 * field.a ) ) ) * ( 1. - fresnel );
		lit *= 1. - ( shade * ( 1. - ( .81 * shelf ) ) );
		bubbles += ( waLight.xyz * ( .13 + ( .28 * direct ) ) ) * smoothstep( .05, .4, bank.x );
	}
	lit *= 1. - ( ( .16 * froth.z ) * ( 1. - shelf ) );
	lit = mix( lit, bubbles, shelf * ( 1. - foam ) );
	foam = max( foam, shelf );
	let waMode: f32 = mode;
	if ( waMode > 17.5 ) {
		// Receiver weights: transmitted (own pixel with the offset withdrawn,
		// screen, survey) and reflected (planar mirror or local trace, local
		// probe, sky). Fresnel splits the pixel between both sides.
		let wSurvey: f32 = viaSurvey;
		let wScreen: f32 = trust * ( 1. - wSurvey );
		let wOwn: f32 = ( 1. - trust ) * ( 1. - wSurvey );
		let wLocal: f32 = localShare;
		let wProbe: f32 = ( 1. - localShare ) * probeShare;
		let wSky: f32 = ( 1. - localShare ) * ( 1. - probeShare );
		let tr: f32 = 1. - fresnel;
		let covered: f32 = smoothstep( -.001, .008, raw );
		let dry: vec3f = waDry( opaque, mode ) * ( 1. - covered );
		if ( waMode == 18. ) {
			return dry + ( vec3f( wOwn * tr, ( wScreen + wSurvey ) * tr, fresnel * ( .3 + ( .7 * ( wLocal + wProbe ) ) ) ) * covered );
		}
		if ( waMode == 19. ) {
			return dry + ( ( waRamp( path / 1.2 ) * ( .25 + ( .75 * smoothstep( .0, .02, path ) ) ) ) * covered );
		}
		var id: vec3f = ( vec3f( 1., .0, .0 ) * wOwn ) * tr;
		var best: f32 = wOwn * tr;
		if ( ( wScreen * tr ) > best ) {
			best = wScreen * tr;
			id = vec3f( .0, 1., .0 );
		}
		if ( ( wSurvey * tr ) > best ) {
			best = wSurvey * tr;
			id = vec3f( .0, .0, 1. );
		}
		if ( ( wLocal * fresnel ) > best ) {
			best = wLocal * fresnel;
			id = vec3f( 1., 1., .0 );
		}
		if ( ( wProbe * fresnel ) > best ) {
			best = wProbe * fresnel;
			id = vec3f( 1., .0, 1. );
		}
		if ( ( wSky * fresnel ) > best ) {
			best = wSky * fresnel;
			id = vec3f( .0, 1., 1. );
		}
		return dry + ( id * covered );
	}
	if ( waMode == 13. ) {
		return vec3f( streak.r, streak.g, streak.r );
	}
	if ( waMode == 14. ) {
		return vec3f( field.b, bank.w, .0 );
	}
	if ( waMode == 16. ) {
		let h: vec2f = vec2f( .032, .0 );
		let curl: f32 = ( ( ( waSite(waField,waFieldS, p + h ).y - waSite(waField,waFieldS, p - h ).y ) - waSite(waField,waFieldS, p + h.yx ).x ) + waSite(waField,waFieldS, p - h.yx ).x ) * 1.04;
		return vec3f( max( .0, curl ), abs( curl ) * .15, max( .0, -curl ) );
	}
	if ( waMode == 17. ) {
		let lift: f32 = ( history.x + hullRest ) * 70.;
		return vec3f( max( .0, lift ), ( .55 * history.z ) + ( .2 * length( field.xy ) ), max( .0, -lift ) ) + vec3f( .03 );
	}
	if ( waMode == 15. ) {
		return vec3f( .0 );
	}
	if ( waMode == 12. ) {
		return vec3f( shelf );
	}
	if ( waMode == 1. ) {
		return vec3f( .45 + ( height * 12. ) );
	}
	if ( waMode == 2. ) {
		return vec3f( .5 ) + ( normal * .5 );
	}
	if ( waMode == 3. ) {
		return vec3f( .28 + ( .26 * flow.x ), white, .28 + ( .26 * flow.y ) );
	}
	if ( waMode == 4. ) {
		return reflection;
	}
	if ( waMode == 5. ) {
		return vec3f( 1. - trust, trust, lightingTrust * .4 );
	}
	if ( waMode == 6. ) {
		return vec3f( path * .37 );
	}
	if ( waMode == 7. ) {
		return vec3f( .32 + ( .29 * focus ) );
	}
	if ( waMode == 8. ) {
		return vec3f( foam );
	}
	if ( waMode == 9. ) {
		return vec3f( fresnel );
	}
	if ( waMode == 10. ) {
		return vec3f( silt );
	}
	if ( waVolume.z > .5 ) {
		let facing: f32 = clamp( dot( up, waSun.xyz ), .0, 1. );
		let lipShade: f32 = smoothstep( .09, .58, at.y - waEye.w ) * ( 1. - foam );
		let scatter: vec3f = ( waTone.rgb * ( 1.19 + ( 1.86 * facing ) ) ) + vec3f( .007, .032, .038 );
		lit = mix( lit, scatter, lipShade * .18 );
	}
	let haze: f32 = 1. - exp( -waAir.w * range );
	lit = mix( lit, waSky.rgb, haze );
	let rim: f32 = 1. - smoothstep( .0, .053, max( .0, raw ) );
	var film: f32 = smoothstep( -.001, .008, raw );
	film *= curtainCover;
	let skim: f32 = smoothstep( -.003, .003, raw ) * ( 1. - smoothstep( .002, .009 + ( .23 * foamPixel ), raw ) );
	var blended: vec3f = mix( opaque, lit * ( 1. - ( .205 * rim ) ), film );
	if ( waBankBounds.z > .0 ) {
		blended += ( ( waSky.rgb * ( .035 + ( .041 * field.a ) ) ) * skim ) * ( 1. - shelf );
	}
	return blended;
}
fn waShadeView(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waSheetDepth:texture_depth_2d,waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler,waBedDepth:texture_depth_2d,waBed:texture_2d<f32>,waBedS:sampler,waRays:texture_2d<f32>,waRaysS:sampler,waMirror:texture_2d<f32>,waMirrorS:sampler, uv: vec2f, mode: f32 ) -> vec3f {
	let sight: vec3f = waView( uv );
	var wet: f32 = waMedium.y;
	var crossing: f32 = 0.;
	var pixel: f32 = 0.;
	var gap: f32 = 1.;
	if ( waPort.x > .0 ) {
		let port: vec3f = waEye.xyz + ( sight * waPort.x );
		gap = port.y - waEye.w;
		if ( abs( gap ) < .19 ) {
			gap = port.y - waWaterY(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS, port.xz );
		}
		pixel = ( waPort.x * waClip.w ) / max( .01, waLens.y );
		wet = 1. - smoothstep( -pixel * .87, pixel * .87, gap );
		crossing = waInterfaceDepth(waSheetDepth, uv );
	} else if ( waSection.w > 1.5 ) {
		let grid: vec2f = uv * 3.;
		var row: vec4f = mix( waCut0, waCut1, clamp( grid.y, .0, 1. ) );
		row = mix( row, waCut2, clamp( grid.y - 1., .0, 1. ) );
		row = mix( row, waCut3, clamp( grid.y - 2., .0, 1. ) );
		gap = mix( row.x, row.y, clamp( grid.x, .0, 1. ) );
		gap = mix( gap, row.z, clamp( grid.x - 1., .0, 1. ) );
		gap = mix( gap, row.w, clamp( grid.x - 2., .0, 1. ) );
		if ( waSection.w > 2.5 ) {
			let port: vec3f = waEye.xyz + ( sight * waSection.z );
			let tile: vec2f = ( port.xz - waWashBox.xy ) * waWashBox.zw;
			let bed: f32 = mix( mix( waCutBed.x, waCutBed.y, uv.x ), mix( waCutBed.z, waCutBed.w, uv.x ), uv.y );
			let depth: f32 = read_waBank(waBank,waBankS, waWashUV( tile ), .0 ).r;
			let weight: f32 = ( smoothstep( .0, .095, min( tile.x, 1. - tile.x ) ) * smoothstep( .0, .14, tile.y ) ) * ( 1. - smoothstep( .92, 1., tile.y ) );
			let shallow: f32 = ( port.y - waMedium.x ) - depth;
			gap = max( bed - port.y, select( mix( gap, shallow, weight ), shallow, waSection.w > 3.5 ) );
		}
		pixel = ( waSection.z * waClip.w ) / max( .01, waLens.y );
		wet = 1. - smoothstep( -pixel, pixel, gap );
	} else if ( waSection.z > .0 ) {
		gap = ( waEye.y - waMedium.x ) + ( waSection.z * ( sight.y - dot( sight.xz, waSection.xy ) ) );
		pixel = ( waSection.z * waClip.w ) / max( .01, waLens.y );
		wet = 1. - smoothstep( -pixel * .87, pixel * .87, gap );
	}
	// surfaceVariant() turns these into one side of the water line.
	if ( wet < -7. ) {
		discard;
		return vec3f( .0 );
	}
	let side: f32 = wet;
	if ( mode == 11. ) {
		return vec3f( .025 + ( .02 * wet ), .07 + ( .72 * wet ), .13 + ( .75 * wet ) );
	}
	var lensUV: vec2f = uv;
	if ( ( waPort.x > .0 ) && ( abs( gap ) < .00128 ) ) {
		// Refraction at the film on a flat camera window bends the view
		// outwards on either side. Use the actual roll of the lens.
		let vertical: vec2f = vec2f( waFrame[0].y, waFrame[1].y ) / waLens.xy;
		let bend: f32 = ( gap * .48 ) * ( 1. - smoothstep( .0, .00128, abs( gap ) ) );
		lensUV = clamp( uv + ( vertical * ( bend / ( waPort.x * max( .36, dot( vertical, vertical ) ) ) ) ), vec2f( .0 ), vec2f( 1. ) );
		crossing = waInterfaceDepth(waSheetDepth, lensUV );
	}
	var colour: vec3f = waComposite(waDepth,waColour,waColourS,waSheetDepth,waField,waFieldS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS,waNoise,waNoiseS,waBubbles,waBubblesS,waEnv,waEnvS,waAirProbe,waAirProbeS,waBedDepth,waBed,waBedS,waRays,waRaysS,waMirror,waMirrorS, lensUV, side, crossing, mode );
	if ( ( ( ( waMistBox.w > .001 ) && ( wet < .5 ) ) && ( mode == .0 ) ) && ( waChart.z > .0 ) ) {
		colour = waMistLight(waSheetDepth,waDepth,waNoise,waNoiseS, colour, waEye.xyz, sight, lensUV );
	}
	// Narrow refracting lip at the glass. Its support is in sensor metres,
	// not a screen-wide colour grade or a fixed horizontal split.
	let lip: f32 = max( pixel * 1.26, select( .00053, .00009, waSection.w > 1.5 ) );
	let dark: f32 = 1. - smoothstep( .0, lip * 1.48, abs( gap ) );
	let bright: f32 = 1. - smoothstep( .0, lip * .61, abs( gap - ( lip * .81 ) ) );
	return ( colour * ( 1. - ( dark * .43 ) ) ) + ( waSky.rgb * ( .062 * bright ) );
}
// Diagnostic inset: a minified copy of the whole frame in another mode.
// slot counts from the right edge; returns local UV, rim and coverage.
fn waPanel( uv: vec2f, slot: f32, kind: f32 ) -> vec4f {
	if ( kind < .0 ) {
		return vec4f( .0 );
	}
	let s: f32 = waInspect.w;
	let margin: vec2f = waClip.zw * 8.;
	let corner: vec2f = vec2f( 1. - ( ( slot + 1. ) * ( s + margin.x ) ), margin.y );
	let local: vec2f = ( uv - corner ) / s;
	if ( ( ( ( local.x < .0 ) || ( local.y < .0 ) ) || ( local.x > 1. ) ) || ( local.y > 1. ) ) {
		return vec4f( .0 );
	}
	let edge: vec2f = ( min( local, vec2f( 1. ) - local ) * s ) / waClip.zw;
	return vec4f( local, 1. - smoothstep( 1., 2., min( edge.x, edge.y ) ), 1. );
}
fn waShade(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waSheetDepth:texture_depth_2d,waDepth:texture_depth_2d,waColour:texture_2d<f32>,waColourS:sampler,waNoise:texture_2d<f32>,waNoiseS:sampler,waBubbles:texture_2d<f32>,waBubblesS:sampler,waEnv:texture_2d<f32>,waEnvS:sampler,waAirProbe:texture_2d<f32>,waAirProbeS:sampler,waBedDepth:texture_depth_2d,waBed:texture_2d<f32>,waBedS:sampler,waRays:texture_2d<f32>,waRaysS:sampler,waMirror:texture_2d<f32>,waMirrorS:sampler, uv: vec2f ) -> vec3f {
	var mode: f32 = waOptions.y;
	var q: vec2f = uv;
	var rim: f32 = .0;
	if ( waInspect.w > .0 ) {
		let a: vec4f = waPanel( uv, .0, waInspect.x );
		let b: vec4f = waPanel( uv, 1., waInspect.y );
		let c: vec4f = waPanel( uv, 2., waInspect.z );
		if ( a.w > .0 ) {
			q = a.xy;
			mode = waInspect.x;
			rim = a.z;
		}
		if ( b.w > .0 ) {
			q = b.xy;
			mode = waInspect.y;
			rim = b.z;
		}
		if ( c.w > .0 ) {
			q = c.xy;
			mode = waInspect.z;
			rim = c.z;
		}
	}
	return mix( waShadeView(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS,waSheetDepth,waDepth,waColour,waColourS,waNoise,waNoiseS,waBubbles,waBubblesS,waEnv,waEnvS,waAirProbe,waAirProbeS,waBedDepth,waBed,waBedS,waRays,waRaysS,waMirror,waMirrorS, q, mode ), vec3f( .9 ), rim );
}`,O=`fn wateryStep(coord:vec2f,val_dsBankRect:vec4f,val_dsWetEdge:vec4f,val_dsArea:vec4f,val_dsGrid:vec4f,val_dsFlow:vec4f,val_dsClock:vec4f,val_dsA:vec4f,val_dsB:vec4f,val_dsC:vec4f,val_dsD:vec4f,val_dsE:vec4f,val_dsF:vec4f,val_dsTouch:vec4f,val_dsBody0:vec4f,val_dsMove0:vec4f,val_dsBody1:vec4f,val_dsMove1:vec4f,val_dsBody2:vec4f,val_dsMove2:vec4f,val_dsBody3:vec4f,val_dsMove3:vec4f,val_dsLast0:vec4f,val_dsLast1:vec4f,val_dsLast2:vec4f,val_dsLast3:vec4f,dsBank:texture_2d<f32>,dsBankS:sampler,dsPast:texture_2d<f32>,dsPastS:sampler,dsField:texture_2d<f32>,dsFieldS:sampler,dsWet:texture_2d<f32>,dsWetS:sampler,dsNoise:texture_2d<f32>,dsNoiseS:sampler,dsContact:texture_2d<f32>,dsContactS:sampler)->vec4f{
dsBankRect=val_dsBankRect;
dsWetEdge=val_dsWetEdge;
dsArea=val_dsArea;
dsGrid=val_dsGrid;
dsFlow=val_dsFlow;
dsClock=val_dsClock;
dsA=val_dsA;
dsB=val_dsB;
dsC=val_dsC;
dsD=val_dsD;
dsE=val_dsE;
dsF=val_dsF;
dsTouch=val_dsTouch;
dsBody0=val_dsBody0;
dsMove0=val_dsMove0;
dsBody1=val_dsBody1;
dsMove1=val_dsMove1;
dsBody2=val_dsBody2;
dsMove2=val_dsMove2;
dsBody3=val_dsBody3;
dsMove3=val_dsMove3;
dsLast0=val_dsLast0;
dsLast1=val_dsLast1;
dsLast2=val_dsLast2;
dsLast3=val_dsLast3;
return dsStep(dsWet,dsWetS,dsField,dsFieldS,dsContact,dsContactS,dsBank,dsBankS,dsPast,dsPastS,dsNoise,dsNoiseS,coord);
}
var<private> dsBankRect:vec4f;
var<private> dsWetEdge:vec4f;
var<private> dsArea:vec4f;
var<private> dsGrid:vec4f;
var<private> dsFlow:vec4f;
var<private> dsClock:vec4f;
var<private> dsA:vec4f;
var<private> dsB:vec4f;
var<private> dsC:vec4f;
var<private> dsD:vec4f;
var<private> dsE:vec4f;
var<private> dsF:vec4f;
var<private> dsTouch:vec4f;
var<private> dsBody0:vec4f;
var<private> dsMove0:vec4f;
var<private> dsBody1:vec4f;
var<private> dsMove1:vec4f;
var<private> dsBody2:vec4f;
var<private> dsMove2:vec4f;
var<private> dsBody3:vec4f;
var<private> dsMove3:vec4f;
var<private> dsLast0:vec4f;
var<private> dsLast1:vec4f;
var<private> dsLast2:vec4f;
var<private> dsLast3:vec4f;
fn read_dsBank(dsBank:texture_2d<f32>,dsBankS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsBank,dsBankS,q,m);}
fn read_dsPast(dsPast:texture_2d<f32>,dsPastS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsPast,dsPastS,vec2f(q.x,1.-q.y),m);}
fn read_dsField(dsField:texture_2d<f32>,dsFieldS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsField,dsFieldS,q,m);}
fn read_dsWet(dsWet:texture_2d<f32>,dsWetS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsWet,dsWetS,q,m);}
fn read_dsNoise(dsNoise:texture_2d<f32>,dsNoiseS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsNoise,dsNoiseS,q,m);}
fn read_dsContact(dsContact:texture_2d<f32>,dsContactS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(dsContact,dsContactS,vec2f(q.x,1.-q.y),m);}
fn dsImpulse( p: vec2f, hit: vec4f ) -> f32 {
	if ( hit.z <= 0. ) {
		return 0.;
	}
	let d: vec2f = p - hit.xy;
	let r: f32 = dot( d, d ) / ( .0023 + ( .0017 * hit.z ) );
	return ( hit.z * exp( -r ) ) * ( 1. - r );
}
fn dsFoot( d: vec2f, body: vec4f ) -> f32 {
	let r: f32 = length( d ) / max( .001, body.z );
	return body.w * ( 1. - smoothstep( .42, 1.18, r ) );
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
fn dsSource( at: vec2f, departure: vec2f, body: vec4f, pace: vec4f, last: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let now: f32 = dsFoot( at - body.xy, body );
	let then: f32 = dsFoot( departure - last.xy, vec4f( body.xyz, last.z ) );
	return now - then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
fn dsAround( at: vec2f, body: vec4f, pace: vec4f ) -> vec2f {
	if ( pace.w <= .0 ) {
		return vec2f( .0 );
	}
	let d: vec2f = at - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let radius: f32 = max( .001, body.z );
	let n: vec2f = d / r;
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / max( r, radius );
	let outside: vec2f = ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) );
	let inside: f32 = 1. - smoothstep( .82 * radius, 1.02 * radius, r );
	let blockage: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	return ( mix( outside, pace.xy, inside ) * blockage ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
fn dsHead( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let d: vec2f = at - body.xy;
	let radius: f32 = max( .001, body.z );
	let r: f32 = max( length( d ), radius );
	let n: vec2f = d / max( length( d ), .0001 );
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / r;
	let local: vec2f = stream + ( ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) ) );
	let speed2: f32 = dot( stream, stream );
	let ideal: f32 = speed2 - dot( local, local );
	let lee: f32 = smoothstep( .1, .7, dot( n, stream ) / max( .001, sqrt( speed2 ) ) );
	let base: f32 = ( ( -.3 * speed2 ) * s ) * s;
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	// Under the hull the angular pattern fades as r², so its Laplacian
	// stays bounded instead of growing as 1/r² towards the centre.
	let inner: f32 = min( 1., dot( d, d ) / ( radius * radius ) );
	return ( ( ( mix( ideal, min( ideal, base ), lee ) * .051 ) * immersion ) * inner ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
fn dsInside( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	return ( 1. - smoothstep( .78 * body.z, 1.04 * body.z, length( at - body.xy ) ) ) * pace.w;
}
fn dsHeight(dsWet:texture_2d<f32>,dsWetS:sampler,dsPast:texture_2d<f32>,dsPastS:sampler, p: vec2f, middle: f32 ) -> f32 {
	let wet: f32 = read_dsWet(dsWet,dsWetS, p, 0. ).r;
	return mix( middle, read_dsPast(dsPast,dsPastS, p, 0. ).r, smoothstep( .0, .017, wet ) );
}
fn dsStep(dsWet:texture_2d<f32>,dsWetS:sampler,dsField:texture_2d<f32>,dsFieldS:sampler,dsContact:texture_2d<f32>,dsContactS:sampler,dsBank:texture_2d<f32>,dsBankS:sampler,dsPast:texture_2d<f32>,dsPastS:sampler,dsNoise:texture_2d<f32>,dsNoiseS:sampler, q: vec2f ) -> vec4f {
	let bottom: vec2f = read_dsWet(dsWet,dsWetS, q, 0. ).rg;
	let depth: f32 = bottom.r;
	if ( depth <= 0. ) {
		return vec4f( 0. );
	}
	let p: vec2f = dsArea.xy + ( q * dsArea.zw );
	let field: vec3f = read_dsField(dsField,dsFieldS, q, 0. ).xyz;
	var velocity: vec2f = dsFlow.xy + ( ( ( field.xy * 255. ) - vec2f( 128. ) ) * dsFlow.z );
	// Waves travel in the undisturbed current. The flow around a hull and
	// the momentum it leaves are not divergence-free on this grid.
	if ( dsTouch.x > .5 ) {
		velocity -= ( ( ( dsAround( p, dsBody0, dsMove0 ) + dsAround( p, dsBody1, dsMove1 ) ) + dsAround( p, dsBody2, dsMove2 ) ) + dsAround( p, dsBody3, dsMove3 ) ) + vec2f( .0 );
		if ( dsTouch.z > .5 ) {
			velocity -= read_dsContact(dsContact,dsContactS, q, 0. ).xy;
		}
	}
	let dt: f32 = dsClock.x;
	var bank: vec4f = vec4f( 0. );
	var coast: f32 = 0.;
	var wash: f32 = 0.;
	if ( dsBankRect.z > .0 ) {
		let bankUV: vec2f = ( p - dsBankRect.xy ) * dsBankRect.zw;
		let sides: vec2f = min( bankUV, vec2f( 1. ) - bankUV );
		let code: vec4f = read_dsBank(dsBank,dsBankS, bankUV, 0. );
		bank = vec4f( ( ( code.xyz * 255. ) - vec3f( 128. ) ) / 127., code.w );
		coast = ( ( 1. - smoothstep( .04, .31, bank.x ) ) * smoothstep( -.05, .006, bank.x ) ) * smoothstep( .0, .018, min( sides.x, sides.y ) );
		let phase: f32 = ( ( ( 3.51858377 * dsClock.w ) + ( 7.82 * bank.x ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 );
		wash = cos( phase );
		let tangent: vec2f = vec2f( bank.z, -bank.y );
		velocity += ( coast * dsWetEdge.z ) * ( ( bank.yz * ( .09 - ( .13 * wash ) ) ) + ( tangent * ( .09 * sin( phase + ( p.y * 5.7 ) ) ) ) );
	}
	var upstream: vec2f = q - ( ( velocity * dt ) / dsArea.zw );
	let energy: f32 = ( field.z * dsFlow.w ) * ( 1. - dsWetEdge.w );
	let dx: vec2f = vec2f( dsGrid.x, .0 );
	let dz: vec2f = vec2f( .0, dsGrid.y );
	var past: vec4f = vec4f( 0. );
	var laplace: f32 = 0.;
	if ( dsClock.y > .5 ) {
		let wet: f32 = read_dsWet(dsWet,dsWetS, upstream, 0. ).r;
		upstream = mix( q, upstream, smoothstep( .0, .013, wet ) );
		past = read_dsPast(dsPast,dsPastS, upstream, 0. );
		let xx: f32 = ( dsHeight(dsWet,dsWetS,dsPast,dsPastS, upstream + dx, past.x ) + dsHeight(dsWet,dsWetS,dsPast,dsPastS, upstream - dx, past.x ) ) - ( 2. * past.x );
		let zz: f32 = ( dsHeight(dsWet,dsWetS,dsPast,dsPastS, upstream + dz, past.x ) + dsHeight(dsWet,dsWetS,dsPast,dsPastS, upstream - dz, past.x ) ) - ( 2. * past.x );
		laplace = ( xx * dsGrid.z ) + ( zz * dsGrid.w );
	}
	let c2: f32 = min( dsClock.z, depth * 9.81 );
	let abc: vec3f = vec3f( dsImpulse( p, dsA ), dsImpulse( p, dsB ), dsImpulse( p, dsC ) );
	let def: vec3f = vec3f( dsImpulse( p, dsD ), dsImpulse( p, dsE ), dsImpulse( p, dsF ) );
	let kick: f32 = dot( abc + def, vec3f( 1. ) );
	let stir: f32 = dot( abs( abc ), vec3f( dsA.w, dsB.w, dsC.w ) ) + dot( abs( def ), vec3f( dsD.w, dsE.w, dsF.w ) );
	let edge: vec2f = min( q, vec2f( 1. ) - q ) * dsArea.zw;
	let damping: f32 = mix( .69, .981, smoothstep( .0, .27, min( edge.x, edge.y ) ) );
	var touch: f32 = .0;
	var hull: f32 = .0;
	var entrained: f32 = .0;
	// The steady hull pressure (bow bulge, flank drawdown) is drawn
	// analytically by the surface. On this grid its Laplacian is too stiff;
	// the solver only carries the displaced volume and the waves it sheds.
	let v: f32 = ( past.y + ( ( dt * c2 ) * laplace ) ) * damping;
	if ( dsTouch.x > .5 ) {
		let departure: vec2f = dsArea.xy + ( upstream * dsArea.zw );
		touch = ( ( ( dsSource( p, departure, dsBody0, dsMove0, dsLast0 ) + dsSource( p, departure, dsBody1, dsMove1, dsLast1 ) ) + dsSource( p, departure, dsBody2, dsMove2, dsLast2 ) ) + dsSource( p, departure, dsBody3, dsMove3, dsLast3 ) ) + .0;
		hull = max( max( dsInside( p, dsBody0, dsMove0 ), dsInside( p, dsBody1, dsMove1 ) ), max( dsInside( p, dsBody2, dsMove2 ), dsInside( p, dsBody3, dsMove3 ) ) );
		touch = max( touch * dsTouch.y, -.35 * depth );
		if ( dsTouch.z > .5 ) {
			entrained = read_dsContact(dsContact,dsContactS, q, 0. ).z;
		}
	}
	let h: f32 = ( ( ( past.x + ( v * dt ) ) - ( .043 * kick ) ) + touch ) * damping;
	let jet: f32 = read_dsNoise(dsNoise,dsNoiseS, ( p * .63 ) - vec2f( .0, dsClock.w * .19 ), 0. ).a;
	var air: f32 = clamp( ( energy - .14 ) * 1.32, .0, 1. ) * smoothstep( .31, .77, jet );
	// Entrained air stays below saturation, so the surface shader breaks
	// it into lace and bubbles instead of an opaque white blanket.
	air = max( air, min( .7, entrained * ( .62 + ( .38 * jet ) ) ) );
	var foam: f32 = max( past.z * exp( -dt * 1.67 ), air ) + ( .48 * abs( kick ) );
	if ( coast > .0 ) {
		let receive: f32 = smoothstep( .16, .88, jet + ( .19 * bank.w ) );
		let swash: f32 = clamp( ( ( .11 + ( bank.w * .62 ) ) + ( dsWetEdge.y * .49 ) ) + ( .2 * max( .0, wash ) ), .0, .91 );
		var source: f32 = ( ( coast * swash ) * receive ) * min( 1., dsWetEdge.x );
		if ( dsWetEdge.w > .5 ) {
			source *= .48 * ( 1. - smoothstep( .02, .086, bank.x ) );
		}
		foam = max( foam, max( past.z * exp( -dt * ( 1.34 - ( coast * .88 ) ) ), source ) );
	}
	var settled: f32 = 0.;
	if ( dsClock.y > .5 ) {
		// Near-bottom turbidity travels more slowly than surface foam.
		settled = read_dsPast(dsPast,dsPastS, mix( q, upstream, .51 ), .0 ).w * exp( -dt * ( .49 + ( .049 / max( .032, depth ) ) ) );
	}
	let mud: f32 = settled + ( ( ( .99 * stir ) + ( ( 2. * abs( touch ) ) * bottom.g ) ) * ( 1. - smoothstep( .23, .94, depth ) ) );
	foam *= 1. - hull;
	return vec4f( clamp( h, -.12, .12 ), clamp( v, -3., 3. ), min( foam, 1. ), min( mud, 1. ) );
}`,k=`fn waGridHash( p: vec2f ) -> f32 {

	let q: vec2f = p - ( floor( p / vec2f( 127., 113. ) ) * vec2f( 127., 113. ) );
	let s: f32 = ( ( 17. * q.x ) + ( 43. * q.y ) ) + ( ( 7. * q.x ) * q.y );
	let k: f32 = s - ( 251. * floor( s / 251. ) );
	let v: f32 = k * ( k + 31. );

	return ( ( v - ( 257. * floor( v / 257. ) ) ) / 128. ) - 1.;

}

fn waGridBand( p: vec2f ) -> f32 {

	let q: vec2f = floor( p );
	let f: vec2f = smoothstep( vec2f( .0 ), vec2f( 1. ), fract( p ) );
	let a: f32 = mix( waGridHash( q ), waGridHash( q + vec2f( 1., .0 ) ), f.x );
	let b: f32 = mix( waGridHash( q + vec2f( .0, 1. ) ), waGridHash( q + vec2f( 1. ) ), f.x );

	return mix( a, b, f.y );

}

fn waGridFroth( p: vec2f ) -> f32 {

	return ( .67 * waGridBand( ( 3.86 * p ) + vec2f( .91 * p.y, -.91 * p.x ) ) ) + ( .33 * waGridBand( ( 8.34 * p ) + vec2f( -3.32 * p.y, 3.32 * p.x ) ) );

}

// One of three samples drifting a third of a cycle apart. Raised cosines
// keep the sum and the energy of their weights constant. Two samples would
// beat twice per cycle. Each pass reads a fresh piece, so nothing loops.

fn waGridParcel( p: vec2f, flow: vec2f, fresh: f32, clock: f32, i: f32 ) -> f32 {

	let at: f32 = clock + ( i * .33333333 );
	let age: f32 = fract( at );
	let n: f32 = floor( at );
	let id: f32 = ( 3. * ( n - ( 128. * floor( n / 128. ) ) ) ) + i;
	let q: vec2f = ( p - ( flow * ( ( age - .5 ) * .81 ) ) ) + ( fresh * ( fract( id * vec2f( .7548777, .5698403 ) ) - vec2f( .5 ) ) );

	return waGridFroth( q ) * ( 1. - cos( 6.2831853 * age ) );

}

fn waDisplace( p: vec4f, a: vec4f, clockData: vec4f, shape: vec4f ) -> vec4f {

	if ( clockData.w > .5 ) {

		return p;

	}

	let at: f32 = clockData.x / .81;
	let s: f32 = dot( a.xy, a.xy );
	let fresh: f32 = .9 * ( 1. - exp( -8. * s ) );
	var grain: f32 = ( waGridParcel( p.xz, a.xy, fresh, at, .0 ) + waGridParcel( p.xz, a.xy, fresh, at, 1. ) ) + waGridParcel( p.xz, a.xy, fresh, at, 2. );
	grain *= .33333333 / sqrt( .5 + ( .5 * exp( -10.5 * s ) ) );
	let y: f32 = ( p.y + a.z ) + ( a.w * ( ( grain + ( ( .43 * grain ) * grain ) ) - .038 ) );
	let air: f32 = clamp( ( p.w * ( .88 + ( .77 * grain ) ) ) + ( ( max( .0, grain - .29 ) * a.w ) * 3.1 ), .0, 1. );

	return vec4f( p.x, y, p.z, air );

}
`,A=`fn wateryInterface(coord:vec2f,val_waEye:vec4f,val_waMotion:vec4f,val_waClock:vec4f,val_waBounds:vec4f,val_waMap:vec4f,val_waFetch:vec4f,val_waTurnA:vec4f,val_waTurnB:vec4f,val_waOrigin:vec4f,val_waGrain:vec4f,val_waDrift:vec4f,val_waPhase:vec4f,val_waTiles:vec4f,val_waBandA:vec4f,val_waBandB:vec4f,val_waDynamics:vec4f,val_waOpt:vec4f,val_waPort:vec4f,val_waBankBounds:vec4f,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler)->vec4f{
waEye=val_waEye;
waMotion=val_waMotion;
waClock=val_waClock;
waBounds=val_waBounds;
waMap=val_waMap;
waFetch=val_waFetch;
waTurnA=val_waTurnA;
waTurnB=val_waTurnB;
waOrigin=val_waOrigin;
waGrain=val_waGrain;
waDrift=val_waDrift;
waPhase=val_waPhase;
waTiles=val_waTiles;
waBandA=val_waBandA;
waBandB=val_waBandB;
waDynamics=val_waDynamics;
waOpt=val_waOpt;
waPort=val_waPort;
waBankBounds=val_waBankBounds;
return waGridPoint(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS,coord);
}
var<private> waEye:vec4f;
var<private> waMotion:vec4f;
var<private> waClock:vec4f;
var<private> waBounds:vec4f;
var<private> waMap:vec4f;
var<private> waFetch:vec4f;
var<private> waTurnA:vec4f;
var<private> waTurnB:vec4f;
var<private> waOrigin:vec4f;
var<private> waGrain:vec4f;
var<private> waDrift:vec4f;
var<private> waPhase:vec4f;
var<private> waTiles:vec4f;
var<private> waBandA:vec4f;
var<private> waBandB:vec4f;
var<private> waDynamics:vec4f;
var<private> waOpt:vec4f;
var<private> waPort:vec4f;
var<private> waBankBounds:vec4f;
fn read_waAtlas(waAtlas:texture_2d_array<f32>,waAtlasS:sampler,q:vec2f,layer:f32,m:f32)->vec4f{return textureSampleLevel(waAtlas,waAtlasS,q,i32(layer),m);}
fn read_waField(waField:texture_2d<f32>,waFieldS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waField,waFieldS,q,m);}
fn read_waHistory(waHistory:texture_2d<f32>,waHistoryS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waHistory,waHistoryS,vec2f(q.x,1.-q.y),m);}
fn read_waBank(waBank:texture_2d<f32>,waBankS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waBank,waBankS,q,m);}
fn read_waSheet(waSheet:texture_2d<f32>,waSheetS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waSheet,waSheetS,vec2f(q.x,1.-q.y),m);}
fn waSample(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32 ) -> vec4f {
	let q: vec2f = p * scale;
	let a: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.x, lod );
	let b: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.y, lod );
	let c: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.z, lod );
	let u: f32 = .5 - frames.w;
	let v: f32 = .5 + frames.w;
	let rays: vec4f = ( b + ( ( a - b ) * ( ( .5 * u ) * u ) ) ) + ( ( c - b ) * ( ( .5 * v ) * v ) );
	return ( ( rays * 255. ) - vec4f( 128., 128., 128., .0 ) ) / vec4f( 346., 346., 1., 52. );
}
fn waLocalWeather(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f ) -> vec4f {
	if ( waFetch.z <= .0 ) {
		return vec4f( waMotion.z, waMotion.z, waMotion.w, 1. );
	}
	let q: vec2f = ( p - waFetch.xy ) * abs( waFetch.zw );
	var w: vec4f = vec4f( .0 );
	if ( waFetch.w < .0 ) {
		w = read_waBank(waBank,waBankS, q, .0 );
	} else {
		w = read_waSheet(waSheet,waSheetS, q, .0 );
	}
	return vec4f( w.xy * 2., w.zw );
}
fn waWindBand(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32, turn: vec4f ) -> vec4f {
	var anchor: vec2f = waOrigin.xy;
	if ( scale == waTiles.y ) {
		anchor = waOrigin.zw;
	}
	if ( waFetch.z <= .0 ) {
		return waSample(waAtlas,waAtlasS, p + anchor, frames, scale, lod );
	}
	let q: vec2f = vec2f( ( turn.x * p.x ) - ( turn.y * p.y ), ( turn.y * p.x ) + ( turn.x * p.y ) ) + anchor;
	let a: vec4f = waSample(waAtlas,waAtlasS, q, frames, scale, lod );
	let b: vec4f = waSample(waAtlas,waAtlasS, vec2f( -q.y, q.x ), frames, scale, lod );
	let g: vec2f = ( a.xy * turn.z ) + ( vec2f( b.y, -b.x ) * turn.w );
	return vec4f( ( turn.x * g.x ) + ( turn.y * g.y ), ( turn.x * g.y ) - ( turn.y * g.x ), ( a.zw * turn.z ) + ( b.zw * turn.w ) );
}
fn waMoving(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, flow: vec2f, lod: f32 ) -> vec4f {
	if ( dot( flow, flow ) < .00001 ) {
		return waWindBand(waAtlas,waAtlasS, p, waBandB, waTiles.y, lod, waTurnB );
	}
	let a: f32 = fract( waPhase.y );
	let b: f32 = fract( a + .5 );
	let u: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( a - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let v: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( b - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let w: f32 = abs( ( 2. * a ) - 1. );
	return mix( u, v, ( w * w ) * ( 3. - ( 2. * w ) ) );
}
fn waSite(waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> vec4f {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let a: vec4f = read_waField(waField,waFieldS, waMap.xy + ( clamp( q, vec2f( 0. ), vec2f( 1. ) ) * ( vec2f( 1. ) - ( 2. * waMap.xy ) ) ), 0. );
	return vec4f( waMotion.xy + ( ( ( a.xy * 255. ) - vec2f( 128. ) ) * ( ( waMap.w * waMap.z ) / 127. ) ), a.z * waMap.w, a.w );
}
fn waBeach(waBank:texture_2d<f32>,waBankS:sampler, p: vec2f ) -> vec4f {
	if ( waBankBounds.z <= 0. ) {
		return vec4f( 1., 0., 0., 0. );
	}
	let uv: vec2f = ( p - waBankBounds.xy ) * waBankBounds.zw;
	let edges: vec2f = min( uv, vec2f( 1. ) - uv );
	let cover: f32 = smoothstep( .0, .022, min( edges.x, edges.y ) );
	let q: vec4f = read_waBank(waBank,waBankS, uv, 0. );
	return mix( vec4f( 1., 0., 0., 0. ), vec4f( ( ( q.xyz * 255. ) - vec3f( 128. ) ) / 127., q.w ), cover );
}
fn waWash(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f, d: f32 ) -> f32 {
	let t: f32 = waClock.x;
	let f: f32 = sin( ( ( ( 3.51858377 * t ) + ( 7.82 * d ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 ) );
	let g: f32 = sin( ( ( ( 4.71238898 * t ) + ( 11.7 * d ) ) - ( p.x * 2.15 ) ) + ( p.y * 1.61 ) );
	return ( ( ( .66 * f ) + ( .34 * g ) ) * ( .005 + ( .019 * waLocalWeather(waBank,waBankS,waSheet,waSheetS, p ).x ) ) ) * waPort.w;
}
// A small speed-dependent drawdown joins the bulge immediately
// upstream of a stone. The surface sampler uses the same metres.
fn waHead( v: vec2f ) -> f32 {
	return .0032 - ( .022 * min( .66, dot( v, v ) ) );
}
fn waWaterY(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> f32 {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let edges: vec2f = min( q, vec2f( 1. ) - q );
	var history: f32 = 0.;
	if ( waDynamics.x > .0 ) {
		history = read_waHistory(waHistory,waHistoryS, q, 0. ).x * smoothstep( .0, .04, min( edges.x, edges.y ) );
	}
	let d: f32 = waBeach(waBank,waBankS, p ).x;
	let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
	let swell: f32 = waWindBand(waAtlas,waAtlasS, p - waPhase.zw, waBandA, waTiles.x, 0., waTurnA ).z;
	let site: vec4f = waSite(waField,waFieldS, p );
	let velocity: vec2f = site.xy;
	let ripple: f32 = waMoving(waAtlas,waAtlasS, p, velocity, 0. ).z;
	var gain: f32 = 1.;
	if ( waFetch.z > .0 ) {
		gain = .19 + ( .9 * min( 1.47, weather.y ) );
	}
	var h: f32 = ( ( swell * ( .00032 + ( .00038 * weather.x ) ) ) + ( ( ripple * .00012 ) * gain ) ) * mix( .43, 1., smoothstep( .0, .53, d ) );
	let wake: f32 = waDrift.w * clamp( site.z, .0, 1. );
	h += ( ( waDrift.z * waHead( velocity ) ) * max( wake, 1. - smoothstep( .19, .62, d ) ) ) - ( .0042 * wake );
	let lip: f32 = ( .0036 * waPort.w ) * exp( -abs( d ) / .021 );
	return ( waEye.w + history ) + ( waOpt.y * ( ( h + lip ) + ( waWash(waBank,waBankS,waSheet,waSheetS, p, d ) * ( 1. - smoothstep( .09, .89, d ) ) ) ) );
}
fn waGridPoint(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, coord: vec2f ) -> vec4f {
	let s: vec2f = ( coord * 2. ) - vec2f( 1. );
	let q: vec2f = s * s;
	let p: vec2f = waEye.xz + ( s * ( vec2f( .21 ) + ( q * ( vec2f( 2.4 ) + ( q * ( vec2f( 8. ) + ( q * 56. ) ) ) ) ) ) );
	return vec4f( p.x, waWaterY(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS, p ), p.y, 1. );
}`,j=`fn wateryCaustics(coord:vec2f,val_waEye:vec4f,val_waMotion:vec4f,val_waClock:vec4f,val_waBounds:vec4f,val_waMap:vec4f,val_waFetch:vec4f,val_waTurnA:vec4f,val_waTurnB:vec4f,val_waOrigin:vec4f,val_waGrain:vec4f,val_waDrift:vec4f,val_waPhase:vec4f,val_waTiles:vec4f,val_waBandA:vec4f,val_waBandB:vec4f,val_waDynamics:vec4f,val_waOpt:vec4f,val_waPort:vec4f,val_waBankBounds:vec4f,val_waSolar:vec4f,val_waLightA:vec4f,val_waLightB:vec4f,val_waLightC:vec4f,val_waSun:vec4f,val_waBandC:vec4f,val_waPool:vec4f,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler)->vec4f{
waEye=val_waEye;
waMotion=val_waMotion;
waClock=val_waClock;
waBounds=val_waBounds;
waMap=val_waMap;
waFetch=val_waFetch;
waTurnA=val_waTurnA;
waTurnB=val_waTurnB;
waOrigin=val_waOrigin;
waGrain=val_waGrain;
waDrift=val_waDrift;
waPhase=val_waPhase;
waTiles=val_waTiles;
waBandA=val_waBandA;
waBandB=val_waBandB;
waDynamics=val_waDynamics;
waOpt=val_waOpt;
waPort=val_waPort;
waBankBounds=val_waBankBounds;
waSolar=val_waSolar;
waLightA=val_waLightA;
waLightB=val_waLightB;
waLightC=val_waLightC;
waSun=val_waSun;
waBandC=val_waBandC;
waPool=val_waPool;
return waLightField(waField,waFieldS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS,coord);
}
var<private> waEye:vec4f;
var<private> waMotion:vec4f;
var<private> waClock:vec4f;
var<private> waBounds:vec4f;
var<private> waMap:vec4f;
var<private> waFetch:vec4f;
var<private> waTurnA:vec4f;
var<private> waTurnB:vec4f;
var<private> waOrigin:vec4f;
var<private> waGrain:vec4f;
var<private> waDrift:vec4f;
var<private> waPhase:vec4f;
var<private> waTiles:vec4f;
var<private> waBandA:vec4f;
var<private> waBandB:vec4f;
var<private> waDynamics:vec4f;
var<private> waOpt:vec4f;
var<private> waPort:vec4f;
var<private> waBankBounds:vec4f;
var<private> waSolar:vec4f;
var<private> waLightA:vec4f;
var<private> waLightB:vec4f;
var<private> waLightC:vec4f;
var<private> waSun:vec4f;
var<private> waBandC:vec4f;
var<private> waPool:vec4f;
fn read_waAtlas(waAtlas:texture_2d_array<f32>,waAtlasS:sampler,q:vec2f,layer:f32,m:f32)->vec4f{return textureSampleLevel(waAtlas,waAtlasS,q,i32(layer),m);}
fn read_waField(waField:texture_2d<f32>,waFieldS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waField,waFieldS,q,m);}
fn read_waHistory(waHistory:texture_2d<f32>,waHistoryS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waHistory,waHistoryS,vec2f(q.x,1.-q.y),m);}
fn read_waBank(waBank:texture_2d<f32>,waBankS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waBank,waBankS,q,m);}
fn read_waSheet(waSheet:texture_2d<f32>,waSheetS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(waSheet,waSheetS,vec2f(q.x,1.-q.y),m);}
fn waSample(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32 ) -> vec4f {
	let q: vec2f = p * scale;
	let a: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.x, lod );
	let b: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.y, lod );
	let c: vec4f = read_waAtlas(waAtlas,waAtlasS, q, frames.z, lod );
	let u: f32 = .5 - frames.w;
	let v: f32 = .5 + frames.w;
	let rays: vec4f = ( b + ( ( a - b ) * ( ( .5 * u ) * u ) ) ) + ( ( c - b ) * ( ( .5 * v ) * v ) );
	return ( ( rays * 255. ) - vec4f( 128., 128., 128., .0 ) ) / vec4f( 346., 346., 1., 52. );
}
fn waLocalWeather(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f ) -> vec4f {
	if ( waFetch.z <= .0 ) {
		return vec4f( waMotion.z, waMotion.z, waMotion.w, 1. );
	}
	let q: vec2f = ( p - waFetch.xy ) * abs( waFetch.zw );
	var w: vec4f = vec4f( .0 );
	if ( waFetch.w < .0 ) {
		w = read_waBank(waBank,waBankS, q, .0 );
	} else {
		w = read_waSheet(waSheet,waSheetS, q, .0 );
	}
	return vec4f( w.xy * 2., w.zw );
}
fn waWindBand(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, frames: vec4f, scale: f32, lod: f32, turn: vec4f ) -> vec4f {
	var anchor: vec2f = waOrigin.xy;
	if ( scale == waTiles.y ) {
		anchor = waOrigin.zw;
	}
	if ( waFetch.z <= .0 ) {
		return waSample(waAtlas,waAtlasS, p + anchor, frames, scale, lod );
	}
	let q: vec2f = vec2f( ( turn.x * p.x ) - ( turn.y * p.y ), ( turn.y * p.x ) + ( turn.x * p.y ) ) + anchor;
	let a: vec4f = waSample(waAtlas,waAtlasS, q, frames, scale, lod );
	let b: vec4f = waSample(waAtlas,waAtlasS, vec2f( -q.y, q.x ), frames, scale, lod );
	let g: vec2f = ( a.xy * turn.z ) + ( vec2f( b.y, -b.x ) * turn.w );
	return vec4f( ( turn.x * g.x ) + ( turn.y * g.y ), ( turn.x * g.y ) - ( turn.y * g.x ), ( a.zw * turn.z ) + ( b.zw * turn.w ) );
}
fn waMoving(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, flow: vec2f, lod: f32 ) -> vec4f {
	if ( dot( flow, flow ) < .00001 ) {
		return waWindBand(waAtlas,waAtlasS, p, waBandB, waTiles.y, lod, waTurnB );
	}
	let a: f32 = fract( waPhase.y );
	let b: f32 = fract( a + .5 );
	let u: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( a - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let v: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( b - .5 ) * .81 ) ), waBandB, waTiles.y, lod, waTurnB );
	let w: f32 = abs( ( 2. * a ) - 1. );
	return mix( u, v, ( w * w ) * ( 3. - ( 2. * w ) ) );
}
fn waSite(waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> vec4f {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let a: vec4f = read_waField(waField,waFieldS, waMap.xy + ( clamp( q, vec2f( 0. ), vec2f( 1. ) ) * ( vec2f( 1. ) - ( 2. * waMap.xy ) ) ), 0. );
	return vec4f( waMotion.xy + ( ( ( a.xy * 255. ) - vec2f( 128. ) ) * ( ( waMap.w * waMap.z ) / 127. ) ), a.z * waMap.w, a.w );
}
fn waBeach(waBank:texture_2d<f32>,waBankS:sampler, p: vec2f ) -> vec4f {
	if ( waBankBounds.z <= 0. ) {
		return vec4f( 1., 0., 0., 0. );
	}
	let uv: vec2f = ( p - waBankBounds.xy ) * waBankBounds.zw;
	let edges: vec2f = min( uv, vec2f( 1. ) - uv );
	let cover: f32 = smoothstep( .0, .022, min( edges.x, edges.y ) );
	let q: vec4f = read_waBank(waBank,waBankS, uv, 0. );
	return mix( vec4f( 1., 0., 0., 0. ), vec4f( ( ( q.xyz * 255. ) - vec3f( 128. ) ) / 127., q.w ), cover );
}
fn waWash(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler, p: vec2f, d: f32 ) -> f32 {
	let t: f32 = waClock.x;
	let f: f32 = sin( ( ( ( 3.51858377 * t ) + ( 7.82 * d ) ) + ( p.x * 1.76 ) ) - ( p.y * .57 ) );
	let g: f32 = sin( ( ( ( 4.71238898 * t ) + ( 11.7 * d ) ) - ( p.x * 2.15 ) ) + ( p.y * 1.61 ) );
	return ( ( ( .66 * f ) + ( .34 * g ) ) * ( .005 + ( .019 * waLocalWeather(waBank,waBankS,waSheet,waSheetS, p ).x ) ) ) * waPort.w;
}
// A small speed-dependent drawdown joins the bulge immediately
// upstream of a stone. The surface sampler uses the same metres.
fn waHead( v: vec2f ) -> f32 {
	return .0032 - ( .022 * min( .66, dot( v, v ) ) );
}
fn waWaterY(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, p: vec2f ) -> f32 {
	let q: vec2f = ( p - waBounds.xy ) * waBounds.zw;
	let edges: vec2f = min( q, vec2f( 1. ) - q );
	var history: f32 = 0.;
	if ( waDynamics.x > .0 ) {
		history = read_waHistory(waHistory,waHistoryS, q, 0. ).x * smoothstep( .0, .04, min( edges.x, edges.y ) );
	}
	let d: f32 = waBeach(waBank,waBankS, p ).x;
	let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
	let swell: f32 = waWindBand(waAtlas,waAtlasS, p - waPhase.zw, waBandA, waTiles.x, 0., waTurnA ).z;
	let site: vec4f = waSite(waField,waFieldS, p );
	let velocity: vec2f = site.xy;
	let ripple: f32 = waMoving(waAtlas,waAtlasS, p, velocity, 0. ).z;
	var gain: f32 = 1.;
	if ( waFetch.z > .0 ) {
		gain = .19 + ( .9 * min( 1.47, weather.y ) );
	}
	var h: f32 = ( ( swell * ( .00032 + ( .00038 * weather.x ) ) ) + ( ( ripple * .00012 ) * gain ) ) * mix( .43, 1., smoothstep( .0, .53, d ) );
	let wake: f32 = waDrift.w * clamp( site.z, .0, 1. );
	h += ( ( waDrift.z * waHead( velocity ) ) * max( wake, 1. - smoothstep( .19, .62, d ) ) ) - ( .0042 * wake );
	let lip: f32 = ( .0036 * waPort.w ) * exp( -abs( d ) / .021 );
	return ( waEye.w + history ) + ( waOpt.y * ( ( h + lip ) + ( waWash(waBank,waBankS,waSheet,waSheetS, p, d ) * ( 1. - smoothstep( .09, .89, d ) ) ) ) );
}
fn waGridPoint(waHistory:texture_2d<f32>,waHistoryS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waField:texture_2d<f32>,waFieldS:sampler, coord: vec2f ) -> vec4f {
	let s: vec2f = ( coord * 2. ) - vec2f( 1. );
	let q: vec2f = s * s;
	let p: vec2f = waEye.xz + ( s * ( vec2f( .21 ) + ( q * ( vec2f( 2.4 ) + ( q * ( vec2f( 8. ) + ( q * 56. ) ) ) ) ) ) );
	return vec4f( p.x, waWaterY(waHistory,waHistoryS,waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waField,waFieldS, p ), p.y, 1. );
}
fn waLightRipples(waAtlas:texture_2d_array<f32>,waAtlasS:sampler, p: vec2f, flow: vec2f, lod: f32 ) -> vec4f {
	let a: f32 = fract( waSolar.y );
	let b: f32 = fract( a + .5 );
	let u: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( a - .5 ) * .81 ) ), waLightB, waTiles.y, lod, waTurnB );
	let v: vec4f = waWindBand(waAtlas,waAtlasS, p - ( flow * ( ( b - .5 ) * .81 ) ), waLightB, waTiles.y, lod, waTurnB );
	let w: f32 = abs( ( 2. * a ) - 1. );
	return mix( u, v, ( w * w ) * ( 3. - ( 2. * w ) ) );
}
fn waBend(waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler, p: vec2f, flow: vec2f ) -> vec2f {
	let weather: vec4f = waLocalWeather(waBank,waBankS,waSheet,waSheetS, p );
	let wind: f32 = weather.x;
	let agitation: f32 = ( weather.y + ( weather.z * .34 ) ) + ( .47 * smoothstep( .22, 1.14, length( flow ) ) );
	var slope: vec2f = waWindBand(waAtlas,waAtlasS, p - waSolar.zw, waLightA, waTiles.x, .0, waTurnA ).xy * ( .26 + ( .57 * wind ) );
	slope += waLightRipples(waAtlas,waAtlasS, p, flow, .21 ).xy * ( .49 + ( .76 * agitation ) );
	if ( waTiles.z > .0 ) {
		slope += waSample(waAtlas,waAtlasS, ( p + ( waSolar.zw * .13 ) ) + waGrain.xy, waLightC, waTiles.z, .72 ).xy * ( .086 + ( .12 * agitation ) );
	}
	if ( waDynamics.x > .0 ) {
		let uv: vec2f = ( p - waBounds.xy ) * waBounds.zw;
		let edge: vec2f = min( uv, vec2f( 1. ) - uv );
		let dx: vec2f = vec2f( waDynamics.x, .0 );
		let dz: vec2f = vec2f( .0, waDynamics.y );
		let x: f32 = read_waHistory(waHistory,waHistoryS, uv + dx, .0 ).x - read_waHistory(waHistory,waHistoryS, uv - dx, .0 ).x;
		let z: f32 = read_waHistory(waHistory,waHistoryS, uv + dz, .0 ).x - read_waHistory(waHistory,waHistoryS, uv - dz, .0 ).x;
		slope += ( vec2f( x, z ) * ( .5 * waDynamics.zw ) ) * smoothstep( .0, .04, min( edge.x, edge.y ) );
	}
	let n: vec3f = normalize( vec3f( -slope.x * waOpt.y, 1., -slope.y * waOpt.y ) );
	let ray: vec3f = refract( -waSun.xyz, n, .7501875 );
	return ray.xz / max( .38, -ray.y );
}
fn waLightField(waField:texture_2d<f32>,waFieldS:sampler,waBank:texture_2d<f32>,waBankS:sampler,waSheet:texture_2d<f32>,waSheetS:sampler,waAtlas:texture_2d_array<f32>,waAtlasS:sampler,waHistory:texture_2d<f32>,waHistoryS:sampler, uv: vec2f ) -> vec4f {
	let p: vec2f = waPool.xy + ( uv / waPool.z );
	let h: f32 = max( .016, .85 * waPool.w );
	let flow: vec2f = waSite(waField,waFieldS, p ).xy;
	let ax: vec2f = waBend(waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS, p + vec2f( h, .0 ), flow );
	let bx: vec2f = waBend(waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS, p - vec2f( h, .0 ), flow );
	let az: vec2f = waBend(waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS, p + vec2f( .0, h ), flow );
	let bz: vec2f = waBend(waBank,waBankS,waSheet,waSheetS,waAtlas,waAtlasS,waHistory,waHistoryS, p - vec2f( .0, h ), flow );
	let x: vec2f = ( ax - bx ) * ( .5 / h );
	let z: vec2f = ( az - bz ) * ( .5 / h );
	let base: vec3f = refract( -waSun.xyz, vec3f( .0, 1., .0 ), .7501875 );
	let offset: vec2f = ( ( ( ( ax + bx ) + az ) + bz ) * .25 ) - ( base.xz / max( .38, -base.y ) );
	return vec4f( offset, x.x + z.y, ( x.x * z.y ) - ( x.y * z.x ) );
}`,M=`fn wateryDrift(coord:vec2f,val_drSeed:vec4f,val_drClock:vec4f,val_drArea:vec4f,val_drTouch:vec4f,val_drBody0:vec4f,val_drMove0:vec4f,val_drBody1:vec4f,val_drMove1:vec4f,val_drBody2:vec4f,val_drMove2:vec4f,val_drBody3:vec4f,val_drMove3:vec4f,drPaths:texture_2d<f32>,drPathsS:sampler,drContact:texture_2d<f32>,drContactS:sampler)->vec4f{
drSeed=val_drSeed;
drClock=val_drClock;
drArea=val_drArea;
drTouch=val_drTouch;
drBody0=val_drBody0;
drMove0=val_drMove0;
drBody1=val_drBody1;
drMove1=val_drMove1;
drBody2=val_drBody2;
drMove2=val_drMove2;
drBody3=val_drBody3;
drMove3=val_drMove3;
return drPosition(drPaths,drPathsS,drContact,drContactS,coord);
}
var<private> drSeed:vec4f;
var<private> drClock:vec4f;
var<private> drArea:vec4f;
var<private> drTouch:vec4f;
var<private> drBody0:vec4f;
var<private> drMove0:vec4f;
var<private> drBody1:vec4f;
var<private> drMove1:vec4f;
var<private> drBody2:vec4f;
var<private> drMove2:vec4f;
var<private> drBody3:vec4f;
var<private> drMove3:vec4f;
fn read_drPaths(drPaths:texture_2d<f32>,drPathsS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(drPaths,drPathsS,q,m);}
fn read_drContact(drContact:texture_2d<f32>,drContactS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(drContact,drContactS,vec2f(q.x,1.-q.y),m);}
fn drPart( w: vec2f, body: vec4f, pace: vec4f ) -> vec2f {
	if ( pace.w <= .0 ) {
		return w;
	}
	let d: vec2f = w - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let radius: f32 = ( body.z * clamp( body.w / ( .3 * body.z ), .0, 1. ) ) * pace.w;
	let pushed: f32 = sqrt( ( r * r ) + ( ( 1.12 * radius ) * radius ) );
	let fade: f32 = 1. - smoothstep( 2.5 * body.z, 4. * body.z, r );
	return body.xy + ( d * mix( 1., pushed / r, fade ) );
}
fn drPosition(drPaths:texture_2d<f32>,drPathsS:sampler,drContact:texture_2d<f32>,drContactS:sampler, coord: vec2f ) -> vec4f {
	let t: f32 = ( drClock.x * drSeed.y ) + drSeed.x;
	let age: f32 = fract( t );
	let spinSeed: f32 = .5 + ( .5 * sin( 93.7 * drSeed.x ) );
	let old: f32 = smoothstep( .22, .91, age ) * step( 1.5, drClock.w );
	let span: f32 = ( ( .166 + ( drSeed.w * 6.2 ) ) + ( .102 * spinSeed ) ) * ( 1. - ( old * ( .26 + ( .54 * spinSeed ) ) ) );
	let phase: f32 = clamp( age + ( ( ( coord.x - .5 ) * span ) * drSeed.y ), .0, 1. );
	let lane: f32 = fract( floor( t ) / drClock.w );
	let texel: vec2f = vec2f( lane + ( ( .5 + ( phase * 64. ) ) / ( 65. * drClock.w ) ), drSeed.z );
	let point: vec4f = read_drPaths(drPaths,drPathsS, texel, 0. );
	let speed: f32 = length( point.zw );
	let perp: vec2f = vec2f( -point.w, point.z ) / max( .032, speed );
	let size: f32 = ( drSeed.w * ( .51 + ( .49 * smoothstep( .0, .23, phase ) ) ) ) * ( 1. - ( .33 * old ) );
	var pos: vec2f = point.xy + ( ( perp * drClock.yz ) * ( ( ( coord.y * 2. ) - 1. ) * size ) );
	let life: f32 = smoothstep( .0, .092, age ) * ( 1. - smoothstep( .42, .99, age ) );
	// Release several neighbouring trails together. A cluster retains
	// its source strength as it separates, travels and curls back.
	let born: f32 = drClock.x - ( age / drSeed.y );
	let origin: vec2f = read_drPaths(drPaths,drPathsS, vec2f( lane + ( .5 / ( 65. * drClock.w ) ), drSeed.z ), 0. ).xy;
	let release: f32 = sin( ( ( 2.984513021 * born ) + ( origin.x * 31. ) ) + ( origin.y * 24. ) );
	let beat: f32 = sin( ( ( 1.462585913 * born ) + ( origin.y * 49. ) ) - ( origin.x * 13. ) );
	let pulse: f32 = .39 + ( .61 * smoothstep( -1.08, .87, release + ( .77 * beat ) ) );
	let sway: f32 = sin( ( ( 1.790707812 * drClock.x ) + ( point.y * 39. ) ) + ( point.x * 28. ) );
	pos += ( perp * drClock.yz ) * ( ( ( .009 * life ) * sway ) * age );
	let breakup: f32 = 1. - ( old * ( .17 + ( .59 * ( .5 + ( .5 * sin( ( drSeed.x * 136.1 ) + ( born * .41887902 ) ) ) ) ) ) );
	var opacity: f32 = ( ( life * pulse ) * breakup ) * smoothstep( .028, .102, speed );
	if ( drTouch.x > .5 ) {
		var world: vec2f = drArea.xy + ( ( ( pos * .5 ) + vec2f( .5 ) ) * drArea.zw );
		if ( drTouch.z > .5 ) {
			let left: vec4f = read_drContact(drContact,drContactS, ( pos * .5 ) + vec2f( .5 ), 0. );
			world += left.xy * drTouch.y;
			opacity *= 1. - ( .82 * left.w );
		}
		world = drPart( world, drBody0, drMove0 );
		world = drPart( world, drBody1, drMove1 );
		world = drPart( world, drBody2, drMove2 );
		world = drPart( world, drBody3, drMove3 );
		pos = ( ( ( world - drArea.xy ) / drArea.zw ) * 2. ) - vec2f( 1. );
	}
	return vec4f( pos, opacity, drSeed.x );
}`,N=`fn wateryInk(coord:vec2f,val_drMask:vec4f,drNoise:texture_2d<f32>,drNoiseS:sampler,drCells:texture_2d<f32>,drCellsS:sampler)->vec4f{
drMask=val_drMask;
return drInk(drNoise,drNoiseS,drCells,drCellsS,coord);
}
var<private> drMask:vec4f;
fn read_drNoise(drNoise:texture_2d<f32>,drNoiseS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(drNoise,drNoiseS,q,m);}
fn read_drCells(drCells:texture_2d<f32>,drCellsS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(drCells,drCellsS,q,m);}
fn drInk(drNoise:texture_2d<f32>,drNoiseS:sampler,drCells:texture_2d<f32>,drCellsS:sampler, coord: vec2f ) -> vec4f {
	let q: vec2f = ( coord * 2. ) - vec2f( 1. );
	let seed: f32 = drMask.w;
	let offset: vec2f = vec2f( seed * 1.7, seed * 25.1 );
	let uv: vec2f = ( coord * vec2f( .389, .153 ) ) + offset;
	let tuft: f32 = read_drNoise(drNoise,drNoiseS, uv, .72 ).a;
	let grain: f32 = read_drNoise(drNoise,drNoiseS, uv * 2.56, 1.2 ).a;
	let taper: f32 = 1. - ( q.x * q.x );
	let lateral: f32 = q.y + ( ( tuft - .5 ) * .57 );
	let body: f32 = taper - ( ( lateral * lateral ) * 1.56 );
	let rough: f32 = ( ( body * .60 ) + ( 1.02 * ( tuft - .5 ) ) ) + ( .57 * ( grain - .5 ) );
	let soft: f32 = smoothstep( -.07, .83, body ) * smoothstep( .0, .35, taper );
	let fringe: f32 = smoothstep( .18, .66, rough ) * soft;
	let cells: vec4f = read_drCells(drCells,drCellsS, uv * .82, 1.32 );
	let flecks: f32 = ( ( 1. - ( cells.r * 1.35 ) ) + ( cells.g * .86 ) ) + ( ( cells.b - .5 ) * .33 );
	return vec4f( drMask.z * vec2f( fringe * flecks, .37 * soft ), .0, 1. );
}`,P=`fn wateryWake(coord:vec2f,val_wkArea:vec4f,val_wkMap:vec4f,val_wkFlow:vec4f,val_wkBankRect:vec4f,val_wkTouchArea:vec4f,val_wkCore0:vec4f,val_wkMotion0:vec4f,val_wkStrain0:vec4f,val_wkCore1:vec4f,val_wkMotion1:vec4f,val_wkStrain1:vec4f,val_wkCore2:vec4f,val_wkMotion2:vec4f,val_wkStrain2:vec4f,val_wkCore3:vec4f,val_wkMotion3:vec4f,val_wkStrain3:vec4f,val_wkCore4:vec4f,val_wkMotion4:vec4f,val_wkStrain4:vec4f,val_wkCore5:vec4f,val_wkMotion5:vec4f,val_wkStrain5:vec4f,val_wkCore6:vec4f,val_wkMotion6:vec4f,val_wkStrain6:vec4f,val_wkCore7:vec4f,val_wkMotion7:vec4f,val_wkStrain7:vec4f,val_wkCore8:vec4f,val_wkMotion8:vec4f,val_wkStrain8:vec4f,val_wkCore9:vec4f,val_wkMotion9:vec4f,val_wkStrain9:vec4f,val_wkCore10:vec4f,val_wkMotion10:vec4f,val_wkStrain10:vec4f,val_wkCore11:vec4f,val_wkMotion11:vec4f,val_wkStrain11:vec4f,val_wkCore12:vec4f,val_wkMotion12:vec4f,val_wkStrain12:vec4f,val_wkCore13:vec4f,val_wkMotion13:vec4f,val_wkStrain13:vec4f,val_wkCore14:vec4f,val_wkMotion14:vec4f,val_wkStrain14:vec4f,val_wkCore15:vec4f,val_wkMotion15:vec4f,val_wkStrain15:vec4f,val_wkCore16:vec4f,val_wkMotion16:vec4f,val_wkStrain16:vec4f,val_wkCore17:vec4f,val_wkMotion17:vec4f,val_wkStrain17:vec4f,val_wkCore18:vec4f,val_wkMotion18:vec4f,val_wkStrain18:vec4f,val_wkCore19:vec4f,val_wkMotion19:vec4f,val_wkStrain19:vec4f,val_wkCore20:vec4f,val_wkMotion20:vec4f,val_wkStrain20:vec4f,val_wkCore21:vec4f,val_wkMotion21:vec4f,val_wkStrain21:vec4f,val_wkCore22:vec4f,val_wkMotion22:vec4f,val_wkStrain22:vec4f,val_wkCore23:vec4f,val_wkMotion23:vec4f,val_wkStrain23:vec4f,val_wkTouch:vec4f,val_wkBody0:vec4f,val_wkMove0:vec4f,val_wkBody1:vec4f,val_wkMove1:vec4f,val_wkBody2:vec4f,val_wkMove2:vec4f,val_wkBody3:vec4f,val_wkMove3:vec4f,wkBase:texture_2d<f32>,wkBaseS:sampler,wkBank:texture_2d<f32>,wkBankS:sampler,wkContact:texture_2d<f32>,wkContactS:sampler)->vec4f{
wkArea=val_wkArea;
wkMap=val_wkMap;
wkFlow=val_wkFlow;
wkBankRect=val_wkBankRect;
wkTouchArea=val_wkTouchArea;
wkCore0=val_wkCore0;
wkMotion0=val_wkMotion0;
wkStrain0=val_wkStrain0;
wkCore1=val_wkCore1;
wkMotion1=val_wkMotion1;
wkStrain1=val_wkStrain1;
wkCore2=val_wkCore2;
wkMotion2=val_wkMotion2;
wkStrain2=val_wkStrain2;
wkCore3=val_wkCore3;
wkMotion3=val_wkMotion3;
wkStrain3=val_wkStrain3;
wkCore4=val_wkCore4;
wkMotion4=val_wkMotion4;
wkStrain4=val_wkStrain4;
wkCore5=val_wkCore5;
wkMotion5=val_wkMotion5;
wkStrain5=val_wkStrain5;
wkCore6=val_wkCore6;
wkMotion6=val_wkMotion6;
wkStrain6=val_wkStrain6;
wkCore7=val_wkCore7;
wkMotion7=val_wkMotion7;
wkStrain7=val_wkStrain7;
wkCore8=val_wkCore8;
wkMotion8=val_wkMotion8;
wkStrain8=val_wkStrain8;
wkCore9=val_wkCore9;
wkMotion9=val_wkMotion9;
wkStrain9=val_wkStrain9;
wkCore10=val_wkCore10;
wkMotion10=val_wkMotion10;
wkStrain10=val_wkStrain10;
wkCore11=val_wkCore11;
wkMotion11=val_wkMotion11;
wkStrain11=val_wkStrain11;
wkCore12=val_wkCore12;
wkMotion12=val_wkMotion12;
wkStrain12=val_wkStrain12;
wkCore13=val_wkCore13;
wkMotion13=val_wkMotion13;
wkStrain13=val_wkStrain13;
wkCore14=val_wkCore14;
wkMotion14=val_wkMotion14;
wkStrain14=val_wkStrain14;
wkCore15=val_wkCore15;
wkMotion15=val_wkMotion15;
wkStrain15=val_wkStrain15;
wkCore16=val_wkCore16;
wkMotion16=val_wkMotion16;
wkStrain16=val_wkStrain16;
wkCore17=val_wkCore17;
wkMotion17=val_wkMotion17;
wkStrain17=val_wkStrain17;
wkCore18=val_wkCore18;
wkMotion18=val_wkMotion18;
wkStrain18=val_wkStrain18;
wkCore19=val_wkCore19;
wkMotion19=val_wkMotion19;
wkStrain19=val_wkStrain19;
wkCore20=val_wkCore20;
wkMotion20=val_wkMotion20;
wkStrain20=val_wkStrain20;
wkCore21=val_wkCore21;
wkMotion21=val_wkMotion21;
wkStrain21=val_wkStrain21;
wkCore22=val_wkCore22;
wkMotion22=val_wkMotion22;
wkStrain22=val_wkStrain22;
wkCore23=val_wkCore23;
wkMotion23=val_wkMotion23;
wkStrain23=val_wkStrain23;
wkTouch=val_wkTouch;
wkBody0=val_wkBody0;
wkMove0=val_wkMove0;
wkBody1=val_wkBody1;
wkMove1=val_wkMove1;
wkBody2=val_wkBody2;
wkMove2=val_wkMove2;
wkBody3=val_wkBody3;
wkMove3=val_wkMove3;
return wkField(wkBase,wkBaseS,wkBank,wkBankS,wkContact,wkContactS,coord);
}
var<private> wkArea:vec4f;
var<private> wkMap:vec4f;
var<private> wkFlow:vec4f;
var<private> wkBankRect:vec4f;
var<private> wkTouchArea:vec4f;
var<private> wkCore0:vec4f;
var<private> wkMotion0:vec4f;
var<private> wkStrain0:vec4f;
var<private> wkCore1:vec4f;
var<private> wkMotion1:vec4f;
var<private> wkStrain1:vec4f;
var<private> wkCore2:vec4f;
var<private> wkMotion2:vec4f;
var<private> wkStrain2:vec4f;
var<private> wkCore3:vec4f;
var<private> wkMotion3:vec4f;
var<private> wkStrain3:vec4f;
var<private> wkCore4:vec4f;
var<private> wkMotion4:vec4f;
var<private> wkStrain4:vec4f;
var<private> wkCore5:vec4f;
var<private> wkMotion5:vec4f;
var<private> wkStrain5:vec4f;
var<private> wkCore6:vec4f;
var<private> wkMotion6:vec4f;
var<private> wkStrain6:vec4f;
var<private> wkCore7:vec4f;
var<private> wkMotion7:vec4f;
var<private> wkStrain7:vec4f;
var<private> wkCore8:vec4f;
var<private> wkMotion8:vec4f;
var<private> wkStrain8:vec4f;
var<private> wkCore9:vec4f;
var<private> wkMotion9:vec4f;
var<private> wkStrain9:vec4f;
var<private> wkCore10:vec4f;
var<private> wkMotion10:vec4f;
var<private> wkStrain10:vec4f;
var<private> wkCore11:vec4f;
var<private> wkMotion11:vec4f;
var<private> wkStrain11:vec4f;
var<private> wkCore12:vec4f;
var<private> wkMotion12:vec4f;
var<private> wkStrain12:vec4f;
var<private> wkCore13:vec4f;
var<private> wkMotion13:vec4f;
var<private> wkStrain13:vec4f;
var<private> wkCore14:vec4f;
var<private> wkMotion14:vec4f;
var<private> wkStrain14:vec4f;
var<private> wkCore15:vec4f;
var<private> wkMotion15:vec4f;
var<private> wkStrain15:vec4f;
var<private> wkCore16:vec4f;
var<private> wkMotion16:vec4f;
var<private> wkStrain16:vec4f;
var<private> wkCore17:vec4f;
var<private> wkMotion17:vec4f;
var<private> wkStrain17:vec4f;
var<private> wkCore18:vec4f;
var<private> wkMotion18:vec4f;
var<private> wkStrain18:vec4f;
var<private> wkCore19:vec4f;
var<private> wkMotion19:vec4f;
var<private> wkStrain19:vec4f;
var<private> wkCore20:vec4f;
var<private> wkMotion20:vec4f;
var<private> wkStrain20:vec4f;
var<private> wkCore21:vec4f;
var<private> wkMotion21:vec4f;
var<private> wkStrain21:vec4f;
var<private> wkCore22:vec4f;
var<private> wkMotion22:vec4f;
var<private> wkStrain22:vec4f;
var<private> wkCore23:vec4f;
var<private> wkMotion23:vec4f;
var<private> wkStrain23:vec4f;
var<private> wkTouch:vec4f;
var<private> wkBody0:vec4f;
var<private> wkMove0:vec4f;
var<private> wkBody1:vec4f;
var<private> wkMove1:vec4f;
var<private> wkBody2:vec4f;
var<private> wkMove2:vec4f;
var<private> wkBody3:vec4f;
var<private> wkMove3:vec4f;
fn read_wkBase(wkBase:texture_2d<f32>,wkBaseS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(wkBase,wkBaseS,q,m);}
fn read_wkBank(wkBank:texture_2d<f32>,wkBankS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(wkBank,wkBankS,q,m);}
fn read_wkContact(wkContact:texture_2d<f32>,wkContactS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(wkContact,wkContactS,vec2f(q.x,1.-q.y),m);}
fn wkAdd( sum: vec3f, p: vec2f, v: vec2f, core: vec4f, motion: vec4f, strain: vec4f ) -> vec3f {
	let rel: vec2f = p - core.xy;
	let gradient: vec2f = rel + vec2f( ( rel.x * strain.x ) + ( rel.y * strain.y ), ( rel.x * strain.y ) - ( rel.y * strain.x ) );
	let q: f32 = 1. - ( dot( rel, gradient ) * core.z );
	if ( ( q <= .0 ) || ( motion.z <= .0 ) ) {
		return sum;
	}
	let gain: f32 = ( q * q ) * motion.z;
	let spin: f32 = ( ( q * q ) * q ) * core.w;
	let delta: vec2f = ( ( motion.xy - v ) * ( gain * strain.z ) ) + ( vec2f( -gradient.y, gradient.x ) * spin );
	return vec3f( sum.xy + delta, max( sum.z, gain ) );
}
fn wkFoot( d: vec2f, body: vec4f ) -> f32 {
	let r: f32 = length( d ) / max( .001, body.z );
	return body.w * ( 1. - smoothstep( .42, 1.18, r ) );
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
fn wkSource( at: vec2f, departure: vec2f, body: vec4f, pace: vec4f, last: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let now: f32 = wkFoot( at - body.xy, body );
	let then: f32 = wkFoot( departure - last.xy, vec4f( body.xyz, last.z ) );
	return now - then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
fn wkAround( at: vec2f, body: vec4f, pace: vec4f ) -> vec2f {
	if ( pace.w <= .0 ) {
		return vec2f( .0 );
	}
	let d: vec2f = at - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let radius: f32 = max( .001, body.z );
	let n: vec2f = d / r;
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / max( r, radius );
	let outside: vec2f = ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) );
	let inside: f32 = 1. - smoothstep( .82 * radius, 1.02 * radius, r );
	let blockage: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	return ( mix( outside, pace.xy, inside ) * blockage ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
fn wkHead( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let d: vec2f = at - body.xy;
	let radius: f32 = max( .001, body.z );
	let r: f32 = max( length( d ), radius );
	let n: vec2f = d / max( length( d ), .0001 );
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / r;
	let local: vec2f = stream + ( ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) ) );
	let speed2: f32 = dot( stream, stream );
	let ideal: f32 = speed2 - dot( local, local );
	let lee: f32 = smoothstep( .1, .7, dot( n, stream ) / max( .001, sqrt( speed2 ) ) );
	let base: f32 = ( ( -.3 * speed2 ) * s ) * s;
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	// Under the hull the angular pattern fades as r², so its Laplacian
	// stays bounded instead of growing as 1/r² towards the centre.
	let inner: f32 = min( 1., dot( d, d ) / ( radius * radius ) );
	return ( ( ( mix( ideal, min( ideal, base ), lee ) * .051 ) * immersion ) * inner ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
fn wkInside( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	return ( 1. - smoothstep( .78 * body.z, 1.04 * body.z, length( at - body.xy ) ) ) * pace.w;
}
fn wkField(wkBase:texture_2d<f32>,wkBaseS:sampler,wkBank:texture_2d<f32>,wkBankS:sampler,wkContact:texture_2d<f32>,wkContactS:sampler, coord: vec2f ) -> vec4f {
	var uv: vec2f = coord;
	if ( wkMap.w > .5 ) {
		uv = vec2f( uv.x, 1. - uv.y );
	}
	let base: vec4f = read_wkBase(wkBase,wkBaseS, uv, .0 );
	let p: vec2f = wkArea.xy + ( ( uv - wkMap.xy ) * wkArea.zw );
	var d: f32 = 1.;
	if ( wkBankRect.z > .0 ) {
		let bankUV: vec2f = ( p - wkBankRect.xy ) * wkBankRect.zw;
		if ( ( min( bankUV.x, bankUV.y ) < .0 ) || ( max( bankUV.x, bankUV.y ) > 1. ) ) {
			return base;
		}
		d = ( ( read_wkBank(wkBank,wkBankS, bankUV, .0 ).x * 255. ) - 128. ) / 127.;
	}
	if ( d <= .0 ) {
		return base;
	}
	let v: vec2f = wkFlow.xy + ( ( ( base.xy * 255. ) - vec2f( 128. ) ) * wkFlow.z );
	var sum: vec3f = vec3f( .0 );
	sum = wkAdd( sum, p, v, wkCore0, wkMotion0, wkStrain0 );
	sum = wkAdd( sum, p, v, wkCore1, wkMotion1, wkStrain1 );
	sum = wkAdd( sum, p, v, wkCore2, wkMotion2, wkStrain2 );
	sum = wkAdd( sum, p, v, wkCore3, wkMotion3, wkStrain3 );
	sum = wkAdd( sum, p, v, wkCore4, wkMotion4, wkStrain4 );
	sum = wkAdd( sum, p, v, wkCore5, wkMotion5, wkStrain5 );
	sum = wkAdd( sum, p, v, wkCore6, wkMotion6, wkStrain6 );
	sum = wkAdd( sum, p, v, wkCore7, wkMotion7, wkStrain7 );
	sum = wkAdd( sum, p, v, wkCore8, wkMotion8, wkStrain8 );
	sum = wkAdd( sum, p, v, wkCore9, wkMotion9, wkStrain9 );
	sum = wkAdd( sum, p, v, wkCore10, wkMotion10, wkStrain10 );
	sum = wkAdd( sum, p, v, wkCore11, wkMotion11, wkStrain11 );
	sum = wkAdd( sum, p, v, wkCore12, wkMotion12, wkStrain12 );
	sum = wkAdd( sum, p, v, wkCore13, wkMotion13, wkStrain13 );
	sum = wkAdd( sum, p, v, wkCore14, wkMotion14, wkStrain14 );
	sum = wkAdd( sum, p, v, wkCore15, wkMotion15, wkStrain15 );
	sum = wkAdd( sum, p, v, wkCore16, wkMotion16, wkStrain16 );
	sum = wkAdd( sum, p, v, wkCore17, wkMotion17, wkStrain17 );
	sum = wkAdd( sum, p, v, wkCore18, wkMotion18, wkStrain18 );
	sum = wkAdd( sum, p, v, wkCore19, wkMotion19, wkStrain19 );
	sum = wkAdd( sum, p, v, wkCore20, wkMotion20, wkStrain20 );
	sum = wkAdd( sum, p, v, wkCore21, wkMotion21, wkStrain21 );
	sum = wkAdd( sum, p, v, wkCore22, wkMotion22, wkStrain22 );
	sum = wkAdd( sum, p, v, wkCore23, wkMotion23, wkStrain23 );
	let shore: f32 = smoothstep( .0, .056, d );
	sum *= shore;
	var velocity: vec2f = base.xy + ( sum.xy * wkFlow.w );
	var energy: f32 = max( base.z, sum.z );
	if ( wkTouch.x > .5 ) {
		var extra: vec2f = ( ( wkAround( p, wkBody0, wkMove0 ) + wkAround( p, wkBody1, wkMove1 ) ) + wkAround( p, wkBody2, wkMove2 ) ) + wkAround( p, wkBody3, wkMove3 );
		var air: f32 = .0;
		if ( wkTouch.y > .5 ) {
			let left: vec4f = read_wkContact(wkContact,wkContactS, ( p - wkTouchArea.xy ) / wkTouchArea.zw, .0 );
			extra += left.xy;
			air = left.z;
		}
		velocity += ( extra * shore ) * wkFlow.w;
		energy = max( energy, air * shore );
	}
	return vec4f( velocity, energy, base.w );
}`,F=`fn wateryContact(coord:vec2f,val_ctArea:vec4f,val_ctMap:vec4f,val_ctFlow:vec4f,val_ctGrid:vec4f,val_ctTouch:vec4f,val_ctBody0:vec4f,val_ctMove0:vec4f,val_ctBody1:vec4f,val_ctMove1:vec4f,val_ctBody2:vec4f,val_ctMove2:vec4f,val_ctBody3:vec4f,val_ctMove3:vec4f,ctPast:texture_2d<f32>,ctPastS:sampler,ctField:texture_2d<f32>,ctFieldS:sampler,ctWet:texture_2d<f32>,ctWetS:sampler)->vec4f{
ctArea=val_ctArea;
ctMap=val_ctMap;
ctFlow=val_ctFlow;
ctGrid=val_ctGrid;
ctTouch=val_ctTouch;
ctBody0=val_ctBody0;
ctMove0=val_ctMove0;
ctBody1=val_ctBody1;
ctMove1=val_ctMove1;
ctBody2=val_ctBody2;
ctMove2=val_ctMove2;
ctBody3=val_ctBody3;
ctMove3=val_ctMove3;
return ctStep(ctWet,ctWetS,ctField,ctFieldS,ctPast,ctPastS,coord);
}
var<private> ctArea:vec4f;
var<private> ctMap:vec4f;
var<private> ctFlow:vec4f;
var<private> ctGrid:vec4f;
var<private> ctTouch:vec4f;
var<private> ctBody0:vec4f;
var<private> ctMove0:vec4f;
var<private> ctBody1:vec4f;
var<private> ctMove1:vec4f;
var<private> ctBody2:vec4f;
var<private> ctMove2:vec4f;
var<private> ctBody3:vec4f;
var<private> ctMove3:vec4f;
fn read_ctPast(ctPast:texture_2d<f32>,ctPastS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(ctPast,ctPastS,vec2f(q.x,1.-q.y),m);}
fn read_ctField(ctField:texture_2d<f32>,ctFieldS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(ctField,ctFieldS,q,m);}
fn read_ctWet(ctWet:texture_2d<f32>,ctWetS:sampler,q:vec2f,m:f32)->vec4f{return textureSampleLevel(ctWet,ctWetS,q,m);}
fn ctFoot( d: vec2f, body: vec4f ) -> f32 {
	let r: f32 = length( d ) / max( .001, body.z );
	return body.w * ( 1. - smoothstep( .42, 1.18, r ) );
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
fn ctSource( at: vec2f, departure: vec2f, body: vec4f, pace: vec4f, last: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let now: f32 = ctFoot( at - body.xy, body );
	let then: f32 = ctFoot( departure - last.xy, vec4f( body.xyz, last.z ) );
	return now - then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
fn ctAround( at: vec2f, body: vec4f, pace: vec4f ) -> vec2f {
	if ( pace.w <= .0 ) {
		return vec2f( .0 );
	}
	let d: vec2f = at - body.xy;
	let r: f32 = max( length( d ), .0001 );
	let radius: f32 = max( .001, body.z );
	let n: vec2f = d / r;
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / max( r, radius );
	let outside: vec2f = ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) );
	let inside: f32 = 1. - smoothstep( .82 * radius, 1.02 * radius, r );
	let blockage: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	return ( mix( outside, pace.xy, inside ) * blockage ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
fn ctHead( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	let d: vec2f = at - body.xy;
	let radius: f32 = max( .001, body.z );
	let r: f32 = max( length( d ), radius );
	let n: vec2f = d / max( length( d ), .0001 );
	let stream: vec2f = -pace.xy;
	let s: f32 = radius / r;
	let local: vec2f = stream + ( ( ( ( .5 * s ) * s ) * s ) * ( stream - ( ( 3. * dot( stream, n ) ) * n ) ) );
	let speed2: f32 = dot( stream, stream );
	let ideal: f32 = speed2 - dot( local, local );
	let lee: f32 = smoothstep( .1, .7, dot( n, stream ) / max( .001, sqrt( speed2 ) ) );
	let base: f32 = ( ( -.3 * speed2 ) * s ) * s;
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	// Under the hull the angular pattern fades as r², so its Laplacian
	// stays bounded instead of growing as 1/r² towards the centre.
	let inner: f32 = min( 1., dot( d, d ) / ( radius * radius ) );
	return ( ( ( mix( ideal, min( ideal, base ), lee ) * .051 ) * immersion ) * inner ) * ( 1. - smoothstep( 3. * radius, 5. * radius, r ) );
}
fn ctInside( at: vec2f, body: vec4f, pace: vec4f ) -> f32 {
	if ( pace.w <= .0 ) {
		return .0;
	}
	return ( 1. - smoothstep( .78 * body.z, 1.04 * body.z, length( at - body.xy ) ) ) * pace.w;
}
fn ctAdd( s: vec4f, at: vec2f, body: vec4f, pace: vec4f, dt: f32 ) -> vec4f {
	if ( pace.w <= .0 ) {
		return s;
	}
	let radius: f32 = max( .001, body.z );
	let speed: f32 = length( pace.xy );
	let d: vec2f = at - body.xy;
	let r: f32 = length( d );
	let n: vec2f = d / max( r, .0001 );
	let immersion: f32 = clamp( body.w / ( .45 * radius ), .0, 1. ) * pace.w;
	let gap: f32 = max( .0, r - radius ) / radius;
	let near: f32 = exp( ( -gap * gap ) * 2.78 );
	let inside: f32 = 1. - smoothstep( .78 * radius, 1.04 * radius, r );
	let pull: f32 = 1. - exp( ( ( -dt * 6.5 ) * near ) * immersion );
	let drag: vec2f = s.xy + ( ( pace.xy - s.xy ) * pull );
	let facing: f32 = dot( n, pace.xy / max( .001, speed ) );
	let shoulder: f32 = 1. - ( facing * facing );
	let band: f32 = ( r - ( 1.06 * radius ) ) / ( .34 * radius );
	let shell: f32 = exp( -band * band );
	let lee: f32 = ( 1. - smoothstep( -.6, .1, facing ) ) * exp( ( -gap * gap ) * .69 );
	let shear: f32 = smoothstep( .07, .45, speed ) * ( ( ( .12 * shell ) + ( ( ( .9 * shoulder ) * shoulder ) * shell ) ) + ( .3 * lee ) );
	let plunge: f32 = smoothstep( .03, .32, abs( pace.z ) ) * shell;
	var air: f32 = s.z + ( ( ( ( dt * 5.4 ) * ( shear + plunge ) ) * immersion ) * ( 1. - inside ) );
	air *= 1. - ( inside * immersion );
	let clear: f32 = max( s.w, inside * immersion );
	return vec4f( drag, air, clear );
}
fn ctStep(ctWet:texture_2d<f32>,ctWetS:sampler,ctField:texture_2d<f32>,ctFieldS:sampler,ctPast:texture_2d<f32>,ctPastS:sampler, q: vec2f ) -> vec4f {
	let depth: f32 = read_ctWet(ctWet,ctWetS, q, 0. ).r;
	if ( ( depth <= 0. ) || ( ctTouch.y < .5 ) ) {
		return vec4f( 0. );
	}
	let at: vec2f = ctArea.xy + ( q * ctArea.zw );
	let dt: f32 = ctTouch.x;
	let fq: vec2f = ctMap.xy + ( q * ( vec2f( 1. ) - ( 2. * ctMap.xy ) ) );
	let base: vec2f = ctFlow.xy + ( ( ( read_ctField(ctField,ctFieldS, fq, 0. ).xy * 255. ) - vec2f( 128. ) ) * ctFlow.z );
	let around: vec2f = ( ( ctAround( at, ctBody0, ctMove0 ) + ctAround( at, ctBody1, ctMove1 ) ) + ctAround( at, ctBody2, ctMove2 ) ) + ctAround( at, ctBody3, ctMove3 );
	let here: vec4f = read_ctPast(ctPast,ctPastS, q, 0. ) * ctTouch.z;
	var upstream: vec2f = q - ( ( ( ( base + here.xy ) + around ) * dt ) / ctArea.zw );
	upstream = mix( q, upstream, smoothstep( .0, .013, read_ctWet(ctWet,ctWetS, upstream, 0. ).r ) );
	let dx: vec2f = vec2f( ctGrid.x, .0 );
	let dz: vec2f = vec2f( .0, ctGrid.y );
	var past: vec4f = read_ctPast(ctPast,ctPastS, upstream, 0. );
	let ring: vec4f = ( ( read_ctPast(ctPast,ctPastS, upstream + dx, 0. ) + read_ctPast(ctPast,ctPastS, upstream - dx, 0. ) ) + read_ctPast(ctPast,ctPastS, upstream + dz, 0. ) ) + read_ctPast(ctPast,ctPastS, upstream - dz, 0. );
	past = mix( past, ring * .25, ctGrid.z ) * ctTouch.z;
	var s: vec4f = vec4f( past.xy * exp( -dt * ctGrid.w ), past.z * exp( -dt * .95 ), past.w * exp( -dt * .62 ) );
	s = ctAdd( s, at, ctBody0, ctMove0, dt );
	s = ctAdd( s, at, ctBody1, ctMove1, dt );
	s = ctAdd( s, at, ctBody2, ctMove2, dt );
	s = ctAdd( s, at, ctBody3, ctMove3, dt );
	let shore: f32 = smoothstep( .0, .02, depth );
	return vec4f( clamp( s.xy, vec2f( -2. ), vec2f( 2. ) ) * shore, clamp( s.z, .0, 1. ) * shore, clamp( s.w, .0, 1. ) );
}`,I=(e,t,n)=>U(e,_,x,p(D,t,n),`surface`),L=e=>U(e,m,h,A,`interface`),R=e=>U(e,w,S,j,`sun rays`),z=e=>U(e,b,T,P,`vortex shedding`),B=e=>U(e,C,v,O,`local dynamics`),V=e=>U(e,g,E,F,`contact field`);function H(t,r,o){let s=new e,c=[i().flipY(),u(r)];for(let e of o){let t=a(e.map);c.push(t),e.sampler&&c.push(n(t))}return s.fragmentNode=f(t)(...c),s.vertexNode=l(d.xy,.5,1),s}function U(t,r,o,s,c){let p=[i()],m=[];for(let[e,n]of Object.entries(r))p.push(u(t[e].value,n));for(let[e,r]of Object.entries(o)){let i=t[e],o=a(i.value);o.getUniformHash=()=>o.uuid,m.push({ref:i,node:o}),p.push(o),r!==`depth`&&p.push(n(o))}let h=new e;h.name=`WateryJS `+c;let g=f(s)(...p);return c===`interface`?(h.side=2,h.positionNode=g.xyz,h.fragmentNode=l(1),h.toneMapped=!1):(h.depthTest=h.depthWrite=!1,h.vertexNode=l(d.xy,.5,1),h.fragmentNode=g),h.userData.sync=()=>{for(let{ref:e,node:t}of m)t.value=e.value},h}function W(t,n=!1){let i=a(t.profileMap.value),l=u(t.clockData.value),d=u(t.shape.value),p=f(`
fn waterGrid(map:texture_2d<f32>, id:u32, delta:vec2i, clockData:vec4f, shape:vec4f)->vec4f{
  let dims=vec2i(clockData.yz);
  let row=i32(id)/dims.x;
  let lower=row>=dims.y;
  let index=vec2i(i32(id)%dims.x,select(row,row-dims.y,lower));
  let lo=vec2i(0,select(0,i32(shape.w),lower));
  let origin=clamp(index+delta,lo,dims-1)*vec2i(2,1);
  let a=textureLoad(map,origin+vec2i(1,0),0);
  let p=waDisplace(textureLoad(map,origin,0),a,clockData,shape);
  return vec4f(p.x,select(p.y,p.y-a.z,lower),p.zw);
}
${k}`),m=(e,t)=>p(i,r,o(e,t),l,d),h=m(0,0).toVar();if(n){let t=new e;return t.name=`WateryJS exit distance`,t.toneMapped=!1,t.positionNode=h.xyz,t.fragmentNode=f(`
fn waterRear(view:vec3f)->vec4f{
  let n=cross(dpdx(view),dpdy(view));
  let incidence=abs(dot(n,view))*inverseSqrt(max(1e-28,dot(n,n)*dot(view,view)));
  return vec4f(-view.z,incidence,0.,-1.);
}`)(s),t}let g=f(`
fn waterGridNormal(u:vec3f,v:vec3f,id:u32,data:vec4f)->vec3f{
  let n=cross(v,u);
  return select(n,-n,id>=u32(data.y*data.z))*inverseSqrt(max(1e-16,dot(n,n)));
}`),_=f(`
fn waterGridFilm(map:texture_2d<f32>,id:u32,data:vec4f,foam:f32)->vec3f{
  if(data.w<1.5){return vec3f(foam,1.,1.);}
  let col=i32(data.y);
  let row=i32(id)/col;
  let lower=row>=i32(data.z);
  let cell=vec2i(2*(i32(id)%col)+1,select(row,row-i32(data.z),lower));
  let chart=textureLoad(map,cell,0);
  if(data.w>2.5){return vec3f(foam,chart.x*10.-7.,chart.y);}
  return vec3f(foam,chart.x,select(chart.y,min(chart.y,chart.w),lower));
}`),v=f(`
fn waterGridEncode(n:vec3f,film:vec3f,data:vec4f)->vec4f{
  if(film.z<0.){discard;}
  var oct=n.xz/max(1e-7,dot(abs(n),vec3f(1.)));
  if(n.y<0.){oct=(vec2f(1.)-abs(oct.yx))*(step(vec2f(0.),oct)*2.-1.);}
  var encoded=film.xy;
  if(data.w>2.5){
    let tile=clamp(floor(4.*film.y+.5),-24.,24.);
    encoded=vec2f(tile+.875*clamp(film.x,0.,1.),film.y-.25*tile);
  }
  return vec4f(.5+.5*oct,encoded);
}`),y=m(1,0).xyz.sub(m(-1,0).xyz),b=m(0,1).xyz.sub(m(0,-1).xyz),x=new e;return x.name=`WateryJS displaced sheet`,x.side=2,x.toneMapped=!1,x.positionNode=h.xyz,x.fragmentNode=v(c(g(y,b,r,l)),c(_(i,r,l,h.w)),l),x}function G(r){let o=a(r.drPaths.value),s=a(r.drNoise.value),d=a(r.drCells.value),p=a(r.drContact.value);p.getUniformHash=()=>p.uuid;let m=Object.keys(y).map(e=>e===`drSeed`?t(`drSeed`,`vec4`):u(r[e].value,`vec4`)),h=f(M)(i(),...m,o,n(o),p,n(p)).toVar(),g=c(l(i(),h.zw)),_=new e;return _.name=`WateryJS foam drift`,_.vertexNode=l(h.xy,.5,1),_.fragmentNode=f(N)(g.xy,g,s,n(s),d,n(d)),_.userData.sync=()=>{p.value=r.drContact.value},_}export{V as createContactPass,L as createInterfacePass,R as createLightPass,I as createPass,B as createStep,z as createWakePass,G as driftMaterial,W as gridMaterial,H as gridPass};