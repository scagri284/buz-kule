shader_type canvas_item;
render_mode unshaded, blend_disabled;

// Fener ışığı, platform gölgeleri, taş kabartısı ve parıltı: tek geçiş.
uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear_mipmap;
const int MAX_BOX = 28;
uniform vec2 size = vec2(400.0, 700.0);
uniform vec2 lamp;
uniform float power = 1.0;
uniform int count = 0;
uniform float gloom = 0.0;  // fener söndükçe uzak yerler kararır
uniform vec4 boxes[MAX_BOX];   // x, y, sağ, alt
uniform vec4 emits[MAX_BOX];   // rgb: kendi ışığı, a: gölge gücü

uniform vec3 warm = vec3(1.0, 0.62, 0.27);  // fenerin rengi

float lum(vec3 c) { return dot(c, vec3(0.30, 0.55, 0.15)); }

void fragment() {
	vec2 p = UV * size;
	vec3 base = textureLod(screen, SCREEN_UV, 0.0).rgb;
	vec2 to = lamp - p;
	float d = length(to);
	vec2 dir = to / max(d, 0.001);
	vec2 inv = 1.0 / (vec2(lessThan(abs(to), vec2(0.001))) * 0.001 + to);

	float light = 1.0;
	float ao = 0.0;
	float inside = 0.0;
	vec3 glow = vec3(0.0);
	for (int i = 0; i < count; i++) {
		vec4 b = boxes[i];
		vec2 c = (b.xy + b.zw) * 0.5;
		vec2 h = (b.zw - b.xy) * 0.5;
		float down = p.y - b.y;  // taşın altı basamak basamak daralır
		vec2 q = abs(p - c) - h + vec2(0.4 + 1.1 * step(4.0, down) + 1.9 * step(7.5, down) + 4.2 * smoothstep(23.5, 32.0, down), 0.0);
		float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
		float in_box = smoothstep(0.7, -0.9, sd);
		inside = max(inside, in_box);
		// platformun arkadaki kuleye düşen yumuşak gölgesi
		vec2 r = abs(p - c - vec2(0.0, 11.0)) - h;
		ao = max(ao, exp(-max(length(max(r, 0.0)), 0.0) / 9.0));
		glow += emits[i].rgb * exp(-max(sd, 0.0) / 26.0) * (1.0 - 0.55 * in_box);
		// fenerden bu noktaya giden doğru platformu kesiyor mu
		vec2 t1 = (b.xy - p) * inv;
		vec2 t2 = (b.zw - p) * inv;
		vec2 lo = min(t1, t2);
		vec2 hi = max(t1, t2);
		float a = max(max(lo.x, lo.y), 0.0);
		float e = min(min(hi.x, hi.y), 1.0);
		float soft = 5.0 + a * d * 0.30;
		light *= 1.0 - smoothstep(0.0, soft, (e - a) * d) * emits[i].a * (1.0 - in_box);
	}

	float fall = 1.0 / (1.0 + pow(d / 74.0, 2.0)) * smoothstep(400.0, 120.0, d) * power;
	vec2 px = SCREEN_PIXEL_SIZE * 1.5;
	vec2 g = vec2(
		lum(textureLod(screen, SCREEN_UV + vec2(px.x, 0.0), 0.0).rgb) - lum(textureLod(screen, SCREEN_UV - vec2(px.x, 0.0), 0.0).rgb),
		lum(textureLod(screen, SCREEN_UV + vec2(0.0, px.y), 0.0).rgb) - lum(textureLod(screen, SCREEN_UV - vec2(0.0, px.y), 0.0).rgb));
	float relief = clamp(1.0 - dot(g, dir) * 3.2, 0.45, 1.8);

	float lit = fall * light;
	vec3 ambient = mix(vec3(0.60, 0.70, 0.86), vec3(0.92, 0.90, 0.92), inside) * (1.0 - 0.55 * ao * (1.0 - inside));
	// ışık kendi rengini taşır: mavi taş sıcak ışıkta yeşile kaymaz
	vec3 stone = mix(base, vec3(lum(base)) * 1.25, 0.62 * clamp(lit * 1.6, 0.0, 1.0) * (1.0 - inside));
	float near = mix(0.55, 1.0, smoothstep(10.0, 70.0, d));  // ışığın dibi beyaza patlamasın
	vec3 col = stone * (ambient + warm * lit * near * relief * mix(2.0, 1.9, inside) + glow * 1.1);
	// havadaki toz ışığı tutar: gölgeler huzme gibi görünür
	col += warm * (exp(-d / 80.0) * 0.20 + fall * 0.055) * light * power * (1.0 - inside * 0.75);
	col += glow * 0.16 * (1.0 - inside);

	// parıltı: yalnızca parlak yerlerden taşar
	vec3 bloom = vec3(0.0);
	bloom += max(textureLod(screen, SCREEN_UV, 2.0).rgb - 0.55, 0.0) * 0.40;
	bloom += max(textureLod(screen, SCREEN_UV, 3.5).rgb - 0.42, 0.0) * 0.60;
	bloom += max(textureLod(screen, SCREEN_UV, 5.0).rgb - 0.32, 0.0) * 0.80;
	col += bloom;

	col = mix(col, col * col * (3.0 - 2.0 * min(col, vec3(1.0))), 0.22);  // hafif kontrast
	float reach = mix(420.0, 150.0, gloom);
	col *= mix(1.0, mix(0.13, 1.0, smoothstep(reach + 110.0, reach * 0.45, d)), min(1.0, gloom * 1.8));
	vec3 over = max(col - 0.78, 0.0);
	col = min(col, vec3(0.78)) + 0.22 * (1.0 - exp(-over / 0.22));
	COLOR = vec4(col, 1.0);
}
