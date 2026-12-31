const DEG = Math.PI / 180;
const at = (m, x, z, s, rot = 0, more = {}) => ({ m, x, z, s, rot: rot * DEG, ...more });
const CHIMNEY_A = [0.2, 0.9, -0.22];
const CHIMNEY_B = [0.3, 1.18, -0.1];

const camp = (flag) => [at("tent", -0.25, 0, 1.8, 40), at(flag, 0.6, 0.5, 2.7), at("barrel", 0.1, 0.65, 1.6)];
const cottage = (colour) => [at("building_home_A_" + colour, 0, 0, 1.2, 20, { smoke: CHIMNEY_A }), at("tree_single_B", -0.65, 0.6, 1.3)];
const house = (colour) => [at("building_home_B_" + colour, 0, 0, 1.1, 200, { smoke: CHIMNEY_B }), at("sack", 0.6, 0.55, 2.1)];
const cargo = [at("crate_A_big", -0.4, 0.1, 1.9), at("crate_long_A", 0.3, 0.5, 1.8, 30), at("pallet", 0.4, -0.3, 2.1), at("barrel", 0.65, 0.25, 1.7)];
const boulders = [at("rock_single_A", -0.3, 0.2, 3), at("rock_single_C", 0.35, -0.2, 2.8, 80)];

const RISE = {
	flat: () => 0.12,
	hill: (depth, n) => 0.14 + 0.3 * Math.min(depth, 3) * (0.5 + n),
	crag: (depth, n) => 0.2 + 0.75 * Math.min(depth, 4) * (0.75 + 0.5 * n),
	terrace: (depth) => 0.2 + 0.55 * depth,
};

const DEFAULT_KIT = {
	rise: RISE.hill,
	tree: "tree_single_A",
	heroes: 1,
	hero: [at("tent", 0, 0, 2.6, 30), at("flag_yellow", 0.8, 0.6, 3)],
	village: [camp("flag_red"), camp("flag_blue")],
};

const KITS = {
	"vball-tracker": {
		rise: RISE.flat,
		tree: "tree_single_B",
		heroes: 4,
		hero: [at("net", 0, 0, 1.25, 25), at("flag_red", -1.5, 1, 2.8), at("flag_blue", 1.5, -1, 2.8)],
		village: [
			[at("tent", -0.25, -0.1, 1.9, 23), at("tent", 0.45, 0.2, 1.6, 137), at("barrel", 0, 0.62, 1.6)],
			[at("target", -0.3, 0.1, 2.4, 23), at("weaponrack", 0.3, 0.5, 2)],
			camp("flag_yellow"),
		],
	},
	kegclaude: {
		rise: RISE.crag,
		tree: "tree_single_A",
		heroes: 1,
		hero: [at("building_tower_A_red", 0, 0, 2.7), at("flag_red", 1, 0.6, 3)],
		village: [boulders, house("red"), cottage("red")],
	},
	kegrun: {
		rise: RISE.hill,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("building_windmill_blue", 0, 0, 2.3, 30, { spin: 1 }), at("wheelbarrow", 1.1, 0.6, 1.8)],
		village: [cottage("green"), [at("building_well_blue", 0, 0, 1.6), at("bucket_water", 0.5, 0.4, 1.9)], house("green")],
	},
	"tv-but-better": {
		rise: RISE.terrace,
		tree: "tree_single_A",
		heroes: 1,
		hero: [at("building_tower_B_blue", 0, 0, 2.2), at("flag_blue", 1, 0.5, 3)],
		village: [cottage("blue"), house("blue")],
	},
	"icloud-mover": {
		rise: RISE.flat,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("building_market_red", 0, 0, 2.1, 30), at("crate_A_big", -1.1, 0.8, 1.9)],
		village: [cargo, house("yellow"), cargo],
	},
	boardroom: {
		rise: RISE.hill,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("building_barracks_red", 0, 0, 1.9, 30), at("flag_red", 1.2, 0.8, 3), at("flag_yellow", -1.2, 0.8, 3)],
		village: [house("yellow"), [at("building_well_yellow", 0, 0, 1.6)], cottage("yellow")],
	},
	"partiful-api": {
		rise: RISE.flat,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("tent", 0, 0, 3.4), at("flag_yellow", -1.2, 0.8, 3.4), at("flag_red", 1.2, 0.8, 3.4), at("flag_blue", 0, -1.3, 3.4)],
		village: [camp("flag_green"), [at("barrel", -0.3, 0.1, 1.8), at("barrel", 0.2, 0.4, 1.7), at("flag_red", 0.4, -0.4, 2.8)]],
	},
	kwant: {
		rise: RISE.crag,
		tree: "tree_single_A",
		heroes: 1,
		hero: [at("building_tower_catapult_blue", 0, 0, 2)],
		village: [boulders, [at("target", 0, 0, 2.6), at("weaponrack", 0.6, 0.5, 2)]],
	},
	"keg-watch": {
		rise: RISE.crag,
		tree: "tree_single_A",
		heroes: 1,
		hero: [at("building_tower_A_blue", 0, 0, 2.3)],
		village: [boulders, cottage("blue")],
	},
	"keg-discord": {
		rise: RISE.hill,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("tent", -0.6, 0, 2.1, 20), at("tent", 0.7, 0.4, 2, 140), at("tent", 0.1, -0.9, 2, 260), at("flag_blue", 0, 0.2, 3.4)],
		village: [camp("flag_red"), camp("flag_blue")],
	},
	vivoot: {
		rise: RISE.flat,
		tree: "tree_single_B",
		heroes: 1,
		hero: [at("building_well_blue", 0, 0, 2.6), at("bucket_water", 0.9, 0.7, 2.4)],
		village: [camp("flag_blue")],
	},
	claudespace: {
		rise: RISE.hill,
		tree: "tree_single_A",
		heroes: 1,
		hero: [at("building_destroyed", 0, 0, 1.9, 30)],
		village: [boulders],
	},
};

export const kitFor = (name) => KITS[name] ?? DEFAULT_KIT;
export const terrace = RISE.terrace;
