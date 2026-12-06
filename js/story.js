// ============================================================
//  Story data for "The Long Ride Home"
// ============================================================

// ---------- Rainbows: appear after the rain clears, in the sun's direction ----------
const RAINBOW_COLORS = [0xff5a5a, 0xffa94d, 0xffe066, 0x8ce99a, 0x66d9e8, 0x748ffc, 0xb197fc];

// ---------- Wildlife: foxes that dart between cover at dawn and dusk ----------
const FOX_SPAWNS = [
  { x: -150, z: 30 }, { x: -120, z: 90 }, { x: -185, z: 10 },   // Wolfwood edge
  { x: 90, z: 40 }, { x: 140, z: -30 },                          // east meadows
  { x: -60, z: -200 }, { x: 40, z: -250 }                        // south fields
];

const STORY = {
  title: "The Long Ride Home",
  prologue: [
    "The letter came three days ago, carried over the pass by a stranger with a grey horse.",
    "Grandpa Aldous, who taught you to ride before you could walk, is fading. The village of Emberstead has not been the same since the old lighthouse went dark.",
    "You are the last of his family who still knows the way. The storm season is coming, and there is only one road left: the long ride home.",
    "Your mare Bramble waits at the gate. She always did know when something mattered."
  ],

  chapters: [
    {
      id: 1,
      title: "Chapter I — The Road South",
      intro: [
        "The old road south winds through the Greenwold, tall grass brushing your stirrups.",
        "Grandpa's marker is ahead, where the road bends toward the hills. Ride to it."
      ],
      outro: [
        "You find the marker: a plain stone by a split oak. 'Ride slow, kid,' it says, in his handwriting.",
        "He rode this road every week for forty years. You understand now why he never moved closer."
      ],
      objectives: [
        { type: "goto", x: 60, z: -140, radius: 9, label: "Ride to Grandpa's marker" },
        { type: "collect", item: "lantern", count: 3, label: "Collect lanterns along the way" }
      ],
      collectSpots: [ { x: 20, z: -60 }, { x: 45, z: -100 }, { x: 55, z: -125 } ]
    },
    {
      id: 2,
      title: "Chapter II — The Wolfwood",
      intro: [
        "The road ends where the Wolfwood begins. Grandpa's journal warned you: 'The wood takes the loud and keeps the kind.'",
        "An old hermit lives at the edge of the trees — Mara, who knew Grandpa for decades. Find her cabin."
      ],
      outro: [
        "Mara reads the letter twice, then sets it down. 'So it's come to this. The lighthouse keeper's last kin.'",
        "'The light went out because the old beacon oil is gone. But there is a spring in the hills that burns like oil, blue and clean. My grandmother tapped it. I'll show you — if you ride with me tomorrow.'"
      ],
      objectives: [
        { type: "goto", x: -180, z: 60, radius: 9, label: "Find Mara's cabin in the Wolfwood" }
      ]
    },
    {
      id: 3,
      title: "Chapter III — The Blue Spring",
      intro: [
        "Dawn. Mara rides ahead, marking trees with white stone as you go.",
        "The spring is hidden in a hollow past the ridge. Fill your lanterns from the blue water — gather three."
      ],
      outro: [
        "The water is cold and glows faintly, like a star dissolved in it. Mara smiles as you tie the lanterns shut.",
        "'Now,' she says, 'we ride for the light.'"
      ],
      objectives: [
        { type: "goto", x: 220, z: 180, radius: 10, label: "Ride to the hidden hollow" },
        { type: "collect", item: "spring", count: 3, label: "Fill lanterns at the blue spring" }
      ],
      collectSpots: [ { x: 210, z: 195 }, { x: 232, z: 172 }, { x: 218, z: 160 } ]
    },
    {
      id: 4,
      title: "Chapter IV — The Climb",
      intro: [
        "The lighthouse stands on the Windward Cliffs, and the only way up is the old shepherds' path.",
        "Mara's voice is gone now — she turned back at the ridge. 'The cliff remembers you,' she called. 'Even if you forget.'",
        "Climb to the lighthouse gate."
      ],
      outro: [
        "The gate hangs open. Inside, the great beacon tower is dark and silent, a hundred steps of spiral iron.",
        "At the top, the old lamp housing waits — and so does something else. A stranger, feeding what's left of a fire in the hearth below."
      ],
      objectives: [
        { type: "goto", x: -40, z: -320, radius: 10, label: "Climb to the lighthouse gate" }
      ]
    },
    {
      id: 5,
      title: "Chapter V — The Keeper",
      intro: [
        "The stranger does not look up. 'Aldous sent you? He said you would come. Said the world would need one last rider.'"
      ],
      outro: [
        "The stranger is Silas — the lighthouse keeper's apprentice, who stayed when everyone else left.",
        "'The oil is gone, but the spring-water burns,' he says, looking at your lanterns. 'Light it, and Emberstead will see the road home for years to come.'",
        "Together you climb the hundred steps. You pour the blue fire into the great lamp. It catches — a flame like a morning star.",
        "Below, in the valley, one by one, windows light up. Someone is ringing the village bell."
      ],
      objectives: [
        { type: "goto", x: -40, z: -345, radius: 8, label: "Climb the tower to the lamp" }
      ]
    },
    {
      id: 6,
      title: "Chapter VI — The Long Ride Home",
      intro: [
        "The light burns. The storm breaks harmlessly offshore.",
        "Now there is only one road left to ride: home. Emberstead waits in the valley, and Grandpa's porch light is on."
      ],
      outro: [
        "You ride down the switchbacks with the wind in your mane and the beacon turning behind you.",
        "Emberstead. The bakery, the forge, the schoolyard — everything exactly as he remembered it, because he never stopped remembering it.",
        "Grandpa Aldous is on the porch, wrapped in a blanket, smiling. 'Ride slow,' he says. And you do.",
        "— THE END —",
        "Thank you for riding. Free roam is yours now: the whole world is open."
      ],
      objectives: [
        { type: "goto", x: 0, z: 300, radius: 12, label: "Ride home to Emberstead" }
      ]
    }
  ]
};

// Dialogue for NPCs (index by npc id)
const NPC_DIALOGUE = {
  mara: [
    "Mara: 'The wood is quieter than it used to be. Ride kind, and it will ride kind with you.'",
    "Mara: 'Grandpa Aldous used to bring me bread every solstice. Forty years, never missed.'"
  ],
  silas: [
    "Silas: 'Aldous kept the light for fifty years. His boots wore through at the same spot on the stairs.'"
  ],
  robin: [
    "Robin the cartographer: 'Every map is a portrait of the person who drew it. Mine keeps changing — that's the point.'",
    "Robin: 'The valley keeps secrets. Wishin' stones, foxes at dusk, stars that fall at midnight... I've dedicated my life to writing them all down.'",
    "Robin: 'If you find a wishing stone, press your palm to its rune. They're warmer than they look. Always have been.'"
  ]
};

// ---------- Lore notes: scattered collectible pages of Grandpa's journal ----------
const LORE_NOTES = [
  { id: 'journal1', x: 30, z: 260, title: 'Journal — the first day',
    text: "Bramble was a bad-tempered colt when I got her. She bit. Then she decided I hadn't. Sixty years later she still decides, every morning, whether I ride or walk. So far she has always decided." },
  { id: 'journal2', x: -150, z: 20, title: 'Journal — the Wolfwood',
    text: "Mara asks why I keep coming out this far for bread and conversation. The truth is the wood is the only place left where nobody knows my name. Here I am just a man and a old dog and the trees don't care either way." },
  { id: 'journal3', x: 205, z: 165, title: 'Journal — the spring',
    text: "Found the blue spring again this year, up in the hollow. It burns cold. Silas says that's impossible. Silas has never seen his mother ride a horse in a storm, which is the last time I saw her either." },
  { id: 'journal4', x: -60, z: -280, title: 'Journal — the cliffs',
    text: "Fifty years of climbing these switchbacks and my knees file a complaint every single time. The lighthouse doesn't care. That's why I like it. It asks nothing of you except that you show up." },
  { id: 'journal5', x: 120, z: -60, title: 'Journal — on storms',
    text: "The storm season came early this year. I lit the beacon and watched it sweep the valleys and thought: every light in every window out there is someone deciding the dark doesn't win tonight. Good people, all of them. Tired, but good." },
  { id: 'journal6', x: -250, z: 140, title: 'Journal — Mara',
    text: "Mara says the wood takes the loud and keeps the kind. I think she means it literally. The trees lean away from shouting and grow toward kindness. I have tested this. With a lute. It was not a good experiment." },
  { id: 'journal7', x: 80, z: 120, title: 'Journal — on riding',
    text: "A child asked me today how I ride so sure across open ground. I said: you don't look at where you're going, you look at where you're not. She looked confused. She'll get it in thirty years, or she won't. Either way, ride anyway." },
  { id: 'journal8', x: -20, z: -180, title: 'Journal — the letter',
    text: "If you are reading this, kid, then I was right about you. Don't gild it. Don't make a speech. Just ride home the way you always have — slow enough to see the world, fast enough to beat the rain." }
];

// ---------- Side quest: a letter for Mara ----------
const SIDEQUEST = {
  id: 'letter-for-mara',
  title: 'A Letter for Mara',
  giver: 'thomas',
  steps: [
    { type: 'goto', x: -172, z: 56, radius: 9, label: 'Deliver the letter to Mara' },
    { type: 'return', label: 'Ride back to Old Thomas in Emberstead' }
  ]
};

// ---------- Achievements ----------
const ACHIEVEMENTS = [
  { id: 'first_ride',   name: 'First Ride',        desc: 'Take Bramble out of the village.' },
  { id: 'gallop',       name: 'Wind in the Mane',  desc: 'Reach a full gallop.' },
  { id: 'explorer',     name: 'Wanderer',          desc: 'Discover 5 landmarks.' },
  { id: 'cartographer', name: 'Cartographer',      desc: 'Discover every landmark.' },
  { id: 'scholar',      name: "Grandpa's Scholar", desc: 'Find all 8 journal pages.' },
  { id: 'kindness',     name: 'Kindness Kept',     desc: 'Complete the letter for Mara.' },
  { id: 'keeper',       name: 'The Keeper',        desc: 'Light the lighthouse beacon.' },
  { id: 'homecoming',   name: 'Homecoming',        desc: 'Finish the story.' },
  { id: 'stylist',      name: 'Stylist',           desc: 'Change Bramble\'s coat at the stable.' },
  { id: 'stormrider',   name: 'Stormrider',        desc: 'Gallop in the rain.' },
  { id: 'night_rider',  name: 'Night Rider',       desc: 'Ride at full gallop under the stars.' },
  { id: 'photographer', name: 'The Poet of Valleys', desc: 'Take in photo mode.' },
  { id: 'leaper',       name: 'Fearless',          desc: 'Clear all three logs on the fields road.' },
  { id: 'lamplighter',  name: 'Lamplighter',       desc: 'Light every lantern along the roads.' },
  { id: 'angler',       name: 'Angler',            desc: 'Catch a fish at the Blue Spring.' },
  { id: 'starwish',     name: 'Wish Upon a Star',  desc: 'Watch three shooting stars on a single night ride.' },
  { id: 'afterglow',    name: 'Afterglow',          desc: 'Watch a rainbow rise after the rain.' },
  { id: 'foxwhisperer', name: 'Fox Whisperer',      desc: 'Come within a hoofstep of a wild fox.' },
  { id: 'wishfinder',   name: 'Wishfinder',         desc: 'Find all five wishing stones.' },
  { id: 'fireworkkeeper', name: 'Firework Keeper',  desc: 'Set off fireworks from the village green after dark.' },
  { id: 'starherder',    name: 'Star Herder',       desc: 'Ride through a meadow of falling stars at midnight.' },
  { id: 'fullmoon',      name: 'Silver Path',       desc: 'Gallop under a full moon.' },
  { id: 'wintertrail',   name: 'Winter Trail',      desc: 'Leave a trail of hoofprints across fresh snow.' },
  { id: 'oldfriend',     name: 'A Friend in the Field', desc: 'Find Robin the cartographer at her survey post.' },
  { id: 'wolfbrother',   name: 'Wolf Brother',          desc: 'Become the grey wolf. (V)' },
  { id: 'packhunting',   name: 'The Pack Hunts',        desc: 'Take three hares in a single night.' },
  { id: 'trapperstrade', name: "The Trapper's Trade",   desc: 'Sell your first pelts to Fen at the Wolfwood edge.' },
  { id: 'outlaw',        name: 'Outlaw',                desc: 'Get caught by the posse — and walk away anyway.' },
  { id: 'roadwarden',    name: 'Warden of the Roads',   desc: 'See three road encounters through to the end.' },
  { id: 'hideaway',      name: 'The Wood Keeps a Door', desc: "Find the Hunter's Hideout deep in the Wolfwood." },
  { id: 'wayside',       name: 'A Fire That Waits',     desc: "Find the Wanderer's Camp between the mill and the spring." },
  { id: 'pathwalker',    name: 'The Short Road',        desc: 'Fast travel between two discovered camps.' },
  { id: 'eagleseye',     name: "The Eagle's Road",  desc: 'Ride beneath the golden eagle’s circuit and watch it bank away.' },
  { id: 'wayshrine',     name: 'The Stone Remembers', desc: 'Find the Wayshrine on the hill between the village and the Wolfwood.' },
  { id: 'cometwatch',    name: "The Night's Visitor", desc: 'Watch a comet cross the sky on a clear night.' },
  { id: 'glowfield',     name: 'The Meadow Breathes', desc: 'Ride through the glowing mushroom field of the Wolfwood after dark.' },
  { id: 'athousandlights', name: 'A Thousand Lights', desc: 'Release three lanterns into the night sky in a single night.' },
  { id: 'skymirror', name: 'The Pond Holds the Stars', desc: 'Find the Sky Mirror — an ancient font deep in the Wolfwood.' },
  { id: 'starfallen', name: 'What the Sky Left', desc: 'Find the Fallen Star burning in the high moor.' },
  { id: 'murmuration', name: 'The Evening Murmur', desc: 'Witness starlings wheeling in a living storm above the valley at dusk.' },
  { id: 'wispfinder', name: 'Led by Moonfire', desc: "Follow a will-o'-the-wisp through three leaps to its hidden hoard." },
  { id: 'eldest', name: 'Older Than Roads', desc: 'Find the Eldest Tree keeping its light in the deep Wolfwood.' },
  { id: 'geode', name: 'The Heart of the Hill', desc: 'Find the Crystal Hollow singing beneath the cliffs.' },
  { id: 'dashwin', name: 'Speed of the South Wind', desc: 'Win the Village Dash — beat Rowan home down the long road.' },
  { id: 'stagroad', name: 'Where the Light Went', desc: 'Witness the spectral stag reach the starlit glade — ride slow enough to be allowed.' },
  { id: 'owlthree', name: 'The Wood Answers', desc: 'Hear the wolfwood owl call three times in a single night.' },
  { id: 'rival', name: "The Road's Own", desc: 'Beat Rowan three times at the Village Dash — the road has its own rider now.' },
  { id: 'stonemill', name: 'The Mill That Never Sleeps', desc: 'Find the old stone mill by the river ford, its wheel still turning.' },
  { id: 'heronwatcher', name: 'The Unhurried', desc: 'Watch a heron take flight from the river and settle again, unhurried.' },
  { id: 'horseshow', name: 'The Horse in the Sky', desc: 'Spot the constellation that runs above the valley on a clear night.' },
  { id: 'farmstead', name: 'Bread and Quills', desc: 'Find the old farmstead in the south fields — and the crows that hold the fence line.' },
  { id: 'skipper', name: 'Skimstones', desc: 'Skip a stone five times across the river.' },
  { id: 'ringer', name: 'High Gear', desc: 'Ring a horseshoe on the stake at the village green.' },
  { id: 'catfriend', name: 'A Small Warmth', desc: 'Pet the village cat. It pretends not to mind.' },
  { id: 'otterwatch', name: "The River's Ghost", desc: 'Be close when an otter surfaces a bend ahead.' },
  { id: 'shaftwood', name: 'The Wood Lets Light In', desc: 'Ride under the light shafts of the Wolfwood at dawn or dusk.' },
  { id: 'moonriver', name: 'The Silver Road', desc: 'Ride beside the river when the full moon lays its road on the water.' },
  { id: 'bluefire', name: 'Blue Fire in the Water', desc: 'Stir the night river and let the blue fire follow your wake.' },
  { id: 'aurorariver', name: 'The Sky Lies Down in the River', desc: "Watch the aurora's reflection move on the water at night." },
  { id: 'wellwater', name: 'Down to the Water', desc: 'Draw a bucket from the village well.' },
  { id: 'eveningstar', name: 'The Light Goes Before the Sun', desc: 'See the morning star come out at dusk or dawn.' },
  { id: 'firstcrow', name: 'The Farm Wakes', desc: 'Hear the rooster call the farmstead awake at first light.' },
  { id: 'washday', name: 'Washing Day', desc: 'Galloping past the village washing line when the wind is up.' },
  { id: 'kingfisher', name: "The River's Jewel", desc: 'Watch a kingfisher dive and come up with a fish.' },
  { id: 'bellring', name: 'The Bell Keeps the Hours', desc: 'Hear the village bell ring itself at first light or last.' },
  { id: 'wildherd', name: 'Shadows in the Meadow', desc: 'Spend a quiet, walking moment among the wild horses without scattering them.' },
  { id: 'waterfall', name: 'The Singing Falls', desc: 'Stand in the mist at the foot of the falls, where the river sings.' },
  { id: 'soar', name: 'Feather Weight', desc: 'Send your horse over a fallen log with a full leap.' },
  { id: 'vistaCliffs', name: 'Where the Wind Keeps Watch', desc: 'Stand still on the Windward Cliffs and let the camera breathe.' },
  { id: 'vistaRidge', name: 'The Valley, Whole at Once', desc: 'Stop on the Western Ridge and take in all of it.' },
  { id: 'vistaGate', name: 'Smoke Over Emberstead', desc: 'Pause on Gate Ridge and look back at the village.' },
  { id: 'vistaPot', name: 'Steam Rising over the Valley', desc: 'Pause at the rim of the Steaming Pot and watch the cold air climb.' },
  { id: 'vistaKite', name: 'The Ridge Where the Wind Is Kept', desc: 'Stand on the kite ridge and feel the marsh air move.' },
  { id: 'vistaFalls', name: 'The Singing Falls, Seen', desc: 'Listen to the falls from the east bank overlook.' },
  { id: 'winterfall', name: 'The White Valley', desc: 'Turn the world to winter and watch the valley go quiet under snow.' },
  { id: 'snowman', name: 'Winter Company', desc: 'Roll a snowman up out of the deep winter snow.' },
  { id: 'steamingpot', name: 'Warm Bones', desc: 'Soak in the Steaming Pot, up in the west hills.' },
  { id: 'kite', name: 'Up in the Wind', desc: 'Fly a kite over the south fields on a breezy day.' },
  { id: 'bloodmoon', name: 'The Red Moon', desc: 'Watch a blood moon climb over the valley at deep night.' },
  { id: 'blizzard', name: 'White Wind', desc: 'Ride out a full blizzard on the winter hills.' },
  { id: 'cairn', name: 'A Small Monument', desc: 'Stack a cairn at an overlook — three stones for the road.' },
  { id: 'ducklings', name: 'The Long Line of Ducklings', desc: 'Ride up on a mother duck leading her three ducklings down the river.' },
  { id: 'fogbank', name: 'The Valley Takes a Breath', desc: 'Stand in the gray calm while the fog bank walks up the valley and the far hills disappear.' },
  { id: 'bestiary', name: 'The Valley, Noted', desc: 'Write every resident of the valley into your journal — ten lines, ten breaths.' },
  { id: 'flags', name: 'The Pass Was Prayed For', desc: 'Find the prayer flags snapping in the wind above the Windward Cliffs.' },
  { id: 'frostbreath', name: 'White Ghosts', desc: 'Watch the horse breathe visible ghosts in the winter air.' },
  { id: 'frostdiamonds', name: 'Cold Diamonds', desc: 'Watch the winter frost glitter under the stars, deep in the night.' },
  { id: 'beaver', name: 'The Lodge at the Bend', desc: 'Find the beaver and its lodge of crossed branches working the river bend.' },
  { id: 'doublebow', name: 'The Second Bow', desc: 'Watch the fainter reversed bow rise above the first — after a rain, or inside a shower with the sun still up.' },
  { id: 'weekroad', name: 'A Week on the Road', desc: 'Ride through seven days in the valley.' },
  { id: 'pondlight', name: 'The Spring, Lit', desc: 'Watch the spring pond glow at night — alive with light in summer, holding the aurora in winter.' },
  { id: 'dogfriend', name: 'Someone Walks With You', desc: 'Ask Biscuit, the old village dog, to walk with you.' },
  { id: 'stargazer', name: 'Reader of the Stars', desc: 'Raise your eyes and read the constellations over the valley.' },
  { id: 'skyward', name: 'The Sky, Read Aloud', desc: 'Hold your gaze until every constellation overhead has a name.' },
  { id: 'skater', name: 'Mirror of Ice', desc: 'Glide the length of the river on the winter ice.' },
  { id: 'seasonturn', name: 'The Valley Turns', desc: 'Let four days pass and ride through a turn of the seasons.' },
  { id: 'portrait', name: 'The Portrait', desc: 'Pose your horse in photo mode — head high, grazing, or looking into the lens — and capture it.' },
  { id: 'cloudfloor', name: 'Island Peaks', desc: 'Stand above the cloud sea at dawn or dusk, when the valley fills with white.' },
  { id: 'moonbow', name: "Moonlight's Bow", desc: 'Watch a moonbow rise over the valley on a rainy full-moon night.' },
  { id: 'aurorahowl', name: 'Answered in Light', desc: 'Howl beneath the aurora and wait for the reply.' },
  { id: 'showerhowl', name: 'Under the Falling Stars', desc: 'Howl while a meteor shower crosses the midnight sky.' },
  { id: 'strucktree', name: 'The Struck Tree', desc: 'Watch lightning take a tree in a storm — the black bare trunk stands in the valley all year.' },
  { id: 'digsites', name: 'The Digger', desc: 'Let Biscuit stop and dig while he walks with you.' },
  { id: 'treasurehunter', name: 'Six Small Treasures', desc: 'Gather everything Biscuit has ever dug up for you.' },
  { id: 'skipstone', name: 'One Skip', desc: 'Skip a flat stone across the Blue Spring.' },
  { id: 'skimmer', name: 'The Skimmer', desc: 'Skip a stone five times across the Blue Spring pool.' },
  { id: 'longroad', name: 'The Long Road', desc: 'Ride fifty kilometres — the valley knows your horse by heart.' },
  { id: 'campchef', name: 'Supper on the Fire', desc: 'Cook a fish from your own catch over the wayside camp fire.' },
  { id: 'fairyring', name: 'The Fairy Ring', desc: 'Stand in the circle of mushrooms at the heart of the Wolfwood after dark.' },
  { id: 'fullbasket', name: 'The Full Basket', desc: 'Log every catch of the Blue Spring — silver fish, boot, golden trout and moon carp — in your journal.' },
  { id: 'springchorus', name: 'The Spring Chorus', desc: 'Stand still and quiet at Blue Spring after dark until the whole pool answers in frogs.' },
  { id: 'goodboy', name: 'Good Boy, Biscuit', desc: 'Throw a stick for Biscuit and watch him bring it back — then throw it again.' },
  { id: 'planter', name: 'The Patient Planter', desc: 'Plant a sapling in open earth and come back in a few days to find it has grown.' },
  { id: 'stillwater', name: 'Still Water', desc: 'Stand quiet at the Blue Spring on a clear night and count the stars the pool keeps.' },
  { id: 'benchkeeper', name: 'The Bench That Keeps the View', desc: 'Build a bench at a vista so the view keeps its visitors, and they keep theirs.' },
  { id: 'sitstill', name: 'The Visitor', desc: 'Sit a while on a bench you built and let the valley come to you.' },
  { id: 'signreader', name: 'The Wayfinder', desc: 'Read every signpost in the valley — the directions are carved in wood and grain.' },
  { id: 'koiewatch', name: 'The Pond Keeps Colours', desc: 'Linger at the Blue Spring and watch the koi trace their circles under the water.' },
  { id: 'snowballer', name: 'Snowball Season', desc: 'Scoop a snowball in winter and land it on Biscuit. He will forgive you before you can throw again.' },
  { id: 'migration', name: 'The Long Formation', desc: 'Stand still while the geese cross the valley in V — they are going somewhere better.' },
  { id: 'willowshade', name: 'Shade of the Willow', desc: 'Stand in the willow shade at golden hour — the skiff has been waiting all year.' },
  { id: 'crosswinds', name: 'Crosswinds', desc: 'Stand beneath the patchwork balloon as it crosses the valley — someone up there is waving back.' },
  { id: 'orchardgift', name: "The Orchard's Gift", desc: 'Shake the branches in autumn and let the apples drum down into the grass.' },
  { id: 'squirrelneighbor', name: "The Orchard's Neighbor", desc: 'Shake an apple tree while a squirrel lives in its crown.' },
  { id: 'snailmail', name: 'Snail Mail', desc: 'Spot a snail crossing the wet grass in the rain.' },
  { id: 'windreader', name: 'Wind Reader', desc: 'Stand under the Old Windmill while a storm spins its weathervane.' },
  { id: 'riverqueens', name: "The River's Queens", desc: 'Share the quiet bend with a pair of swans gliding where the herons hunt.' },
  { id: 'woodsdrummer', name: "The Woods' Drummer", desc: 'Stop and listen while the woodpecker works the dead trunk.' },
  { id: 'windhover', name: 'Wind Hover', desc: 'Watch the kestrel hang in the meadow air, then drop like a dropped stone.' },
  { id: 'cliffcircles', name: "The Cliff's Cartographers", desc: 'Stand on the Windward Cliffs while the gulls draw their circles over the light.' },
  { id: 'hedgehogdusk', name: "Evening's Little Passenger", desc: 'Meet a hedgehog foraging in the autumn dusk, and let it uncurl.' },
  { id: 'riverremembers', name: 'The River Remembers', desc: 'Ride the night ford and watch a teal wake glow behind you.' },
  { id: 'springlambs', name: 'Lambs of the Green Hour', desc: 'Two lambs trot behind the ewes in spring — follow them a while.' },
  { id: 'fawnbed', name: 'Who Hides in the Fern', desc: 'Find a fawn bedded in the fern, and let it run to cover.' },
  { id: 'bramblebite', name: "The Bramble's Bounty", desc: 'Pick bramble berries from the hedge in late summer or autumn.' },
  { id: 'noctilucent', name: 'Night-Shining Clouds', desc: 'Ride at midnight under the electric ripples of the night-shining clouds.' },
  { id: 'fogbow', name: 'The White Rainbow', desc: 'Find the fog’s own bow at the grey hour, when the bank rolls in.' },
  { id: 'sundogs', name: "The Sun's Two Siblings", desc: 'Spot the sun’s two bright siblings flanking it on a clear, low-sun day.' },
  { id: 'parhelion', name: "The Sky's Full Crown", desc: 'With the sun’s two siblings, a white parhelic circle runs through the sky and small arcs rise from each dog — the whole crown, in the same cold air.' },
  { id: 'hawkwind', name: 'The Same Wind', desc: 'Stand still under a circling hawk and wait. Eventually it notices, folds a little, and comes down to look — two riders of the same thermal.' },
  { id: 'meadowgift', name: "A Meadow's Gift", desc: 'Stand still in a summer meadow for six unhurried breaths. Eventually one of its wings decides you are a flower, and lands to look.' },
  { id: 'gossamer', name: 'The Valley Lets Go Its Silk', desc: 'Ride out at a walk at first light, before the sun clears the ridge, and share the meadow air with the spiders\' balloons until they brush your sleeve. Dawn is the only hour they fly.' },
  { id: 'ibexcliff', name: "The Cliff's Sure-Footed", desc: 'Meet the ibex herd picking their way along the ledges of the Windward Cliffs.' },
  { id: 'swiftlight', name: 'Swifts over the Light', desc: 'Watch the swifts dart the cliff face at first or last light.' },
  { id: 'bramblebear', name: "The Bramble's Other Guest", desc: 'Watch a bear and her cubs pick through the autumn bramble.' },
  { id: 'minedark', name: 'The Mine That Keeps Its Dark', desc: 'Find the Old Mine — adit open, rails still running out of the dark.' },
  { id: 'cartpush', name: 'The Cart Answers', desc: 'Give the old handcart a push along the rails.' },
  { id: 'batdusk', name: 'Dusk Wings over the Adit', desc: 'Watch the bats stitch the dusk above the Old Mine.' },
  { id: 'poppyfield', name: 'The Meadow in Red', desc: 'Ride through the poppy band burning red in the long grass.' },
  { id: 'downdrift', name: 'The Meadow Lets Go', desc: 'Watch the thistle-down take the west wind in autumn.' },
  { id: 'brocken', name: 'The Giant in the Fog', desc: 'See your own shadow’s halo on the fog from the Windward Cliffs.' },
  { id: 'lenticular', name: 'The Sky’s Still Water', desc: 'Watch lenticular clouds stack over the peaks in a hard wind.' },
  { id: 'gloryroll', name: 'The Valley’s Morning Roll', desc: 'See the morning glory cloud roll the valley at dawn.' },
  { id: 'pheasant', name: 'Roadside Burst', desc: 'Startle a pheasant off the marsh ridge — they always go the way you are not.' },
  { id: 'badger', name: 'The Sett’s Tenants', desc: 'Watch a badger family work the sett at first or last light.' },
  { id: 'moose', name: 'Old Ox of the Lake', desc: 'Watch a moose wade the lake’s shallow shore at first light — the valley’s biggest neighbour keeps its own hours.' },
  { id: 'henge', name: 'The Circle Remembers', desc: 'Ride the ring of standing stones after full dark and let the old runes wake.' },
  { id: 'lynx', name: "The Cliffs' Quiet Cats", desc: "Watch a pair of lynx on the Windward Cliffs at first or last light — the valley's shyest cats, deciding whether you are worth the climb." },
  { id: 'storks', name: 'Home by the Long Light', desc: 'Watch a pair of storks cross the valley at first or last light and settle on the farmstead pole.' },
  { id: 'bison', name: 'Thunder on the Grass', desc: 'Ride among the bison herd on the south meadow and let one of the old ones lift a great head and look back at you.' },
  { id: 'sunflowers', name: 'The Golden Acre', desc: 'Ride into the wild sunflower field beside the old south road and watch the whole patch turn with the wind.' },
  { id: 'devil', name: "The Meadow's Little Storm", desc: 'Stand beside a dust devil as it wanders the south meadow on a high-summer afternoon and watch it lean into the wind.' },
  { id: 'hotspring', name: "The Hill's Warm Breath", desc: 'Find the steaming pool at the foot of the Windward Cliffs and watch its steam rise straight up.' },
  { id: 'shelf', name: 'The Shelf Rolls In', desc: 'Ride while a shelf cloud stacks itself on the western horizon ahead of a storm.' },
  { id: 'virga', name: 'The Rain That Never Lands', desc: 'Watch virga streak out of a distant cloud base and evaporate into dry air before it reaches the ground.' },
  { id: 'diamond', name: 'The Sky Falls Diamonds', desc: 'Stand still on a clear winter night and watch star-sleet — ice crystals glittering down out of the cold air.' },
  { id: 'sunpillar', name: 'The Sun Stands Up', desc: 'Watch the low sun stand up in a tall pillar of light on a clear dawn or dusk — cold air stacking the sun into a column.' },
  { id: 'moonhalo', name: 'The Silver Hoop', desc: 'On a clear night with a full moon, watch a thin silver ring form around the moon — cold air bending the moonlight.' },
  { id: 'shower', name: 'The Passing Shower', desc: 'Ride through a lone rain cloud crossing the fair-weather valley — ninety seconds of rain, then blue sky again.' },
  { id: 'aurorawater', name: 'The River Keeps the Sky', desc: 'Ride the river at night while the aurora is out and watch the water carry the green.' },
  { id: 'showerbow', name: 'A Bow in the Shower', desc: 'Watch a rainbow rise inside a passing shower while the sun is still standing — sun rain, sky bending.' },
  { id: 'mammatus', name: "The Storm's Underbelly", desc: 'Ride while pouches hang beneath the storm cloud base on the west, sagging slow as honey in the wave.' },
  { id: 'greenflash', name: 'The Green Flash', desc: 'Stay with the horizon as the sun leaves — for one second an emerald point hangs where the light bent.' },
  { id: 'carter', name: "The Carter's Nod", desc: 'The last wagon of the day rides the old south road at dusk — meet it and trade a nod for the road\'s news.' },
  { id: 'watched', name: 'The Valley Looks Back', desc: 'Two small lamps at the wolfwood edge, steady a moment too long — then the trees keep whatever was watching.' },
  { id: 'calfgrown', name: 'Tall in the Grass', desc: 'Ten days on the road with the south meadow herd — the calf that trailed the old ones now stands herd-size beside them.' },
  { id: 'postcard', name: 'A Postcard a Day', desc: 'Ride a full day in the valley and let the dusk file a postcard of your view into the gallery — no button needed.' },
  { id: 'marketcart', name: 'The Early Cart', desc: 'Meet the market cart climbing the east trail at first light, and wish it a good road.' },
  { id: 'nacreous', name: 'Mother-of-Pearl', desc: 'Ride a clear winter twilight and watch nacreous clouds — stratospheric ice combing the last light into pastel ribbons.' },
  { id: 'alpenglow', name: 'Alpenglow', desc: 'Watch the snowlines catch the last rose light of a clear morning or evening while the valley waits below in shadow.' },
  { id: 'crepuscular', name: 'Shafts of the Gap', desc: 'Stand in a golden-hour window and watch crepuscular rays cut the air into golden shafts, converging on the sun.' },
  { id: 'cumulus', name: 'The Fair-Weather Sailors', desc: 'Ride a still summer afternoon and watch cumulus towers build over the ridge, hold, and dissolve.' },
  { id: 'satellite', name: 'The Slow Star', desc: 'Catch a satellite crossing the night sky — steady and unhurried, no fire and no twinkle.' },
  { id: 'trapcache', name: "The Trapper's Cache", desc: 'Follow the paw-prints out of the wolfwood in fresh snow and open what the trapper left under the boulder.' },
  { id: 'grainscatter', name: 'Scatter and Gather', desc: 'Stop in the hen yard and scatter a handful of grain — three hens will forget everything else.' },
  { id: 'snowroller', name: 'Snow Rollers', desc: 'In deep winter with the wind up, catch the fresh snow drummed into growing rolls across an open field.' },
  { id: 'tumbleweed', name: 'The Rolling Country', desc: 'On a gust front in summer or autumn, watch a tumbleweed — a dead ball of grass — run the fields past you.' },
  { id: 'skatewatch', name: 'The River Runs Skates', desc: 'In deep winter, catch a skater running the frozen river’s whole length, leaning into every bend of the channel.' },
  { id: 'oldfriends', name: 'Old Friends', desc: 'Pat Bramble mid-ride — a tap on his neck, no words needed.' },
  { id: 'moondogs', name: 'Hounds at the Moon', desc: 'See the pair of faint lights flanking a full moon on a halo night.' },
  { id: 'hail', name: 'Hail on the Hard Road', desc: 'Ride through a summer storm’s hail — beads of ice skipping off the road and the horse’s coat.' },
  { id: 'windfall', name: 'Windfall', desc: 'Pick an apple out of the orchard grass and hold it out to Bramble from the saddle.' },
  { id: 'firstsnow', name: "The Year's First Snow", desc: 'Watch the season’s first snow settle over the valley — once per ride, it still counts.' },
  { id: 'duckbread', name: 'Bread for the Line', desc: 'Scatter crumbs at the duck family and let the four of them settle around them.' },
  { id: 'duckscatter', name: "The River's Hurry", desc: 'Cut inside eight metres and watch the family bolt: mother first, ducklings in her wake.' },
  { id: 'ford', name: "The River's Own Gate", desc: 'Ride the mill ford — the shallow closes over the hooves, pushes back, and opens again behind.' },
  { id: 'elmosfire', name: 'The Saint on the Mill', desc: 'Watch St. Elmo’s fire burn on the weathervane tip while the storm is overhead.' },
  { id: 'beltvenus', name: 'The Rose Above the Shadow', desc: 'Turn from the sun at twilight and watch the Earth’s own shadow rise, with the Belt of Venus above it.' },
  { id: 'cavemouth', name: 'The Mouth of the Old Hill', desc: 'Stand at the dark door of the Wolfwood cave, under the tawny eyes — the cool air breathes out to meet you.' },
  { id: 'caveecho', name: 'What the Hill Answers', desc: 'Call into the dark of the Wolfwood cave and wait — three replies, a little further off each time.' },
  { id: 'leafkick', name: 'The Autumn Gives Way', desc: 'Take a leaf pile at speed and scatter it across the valley — it regrows by morning.' },
  { id: 'owlanswer', name: 'The Wood Answers Back', desc: 'Howl at night within earshot of the Wolfwood owls, and wait — hoot for hoot.' },
  { id: 'calfleaves', name: 'The Herd Carries On', desc: 'Let the calf you watched grow run with the bulls — the herd goes on without a calf behind it.' },
  { id: 'frostsmoke', name: 'The River Breathes', desc: 'Watch frost smoke rise off the open river on a deep-winter night.' },
  { id: 'firesync', name: 'The Meadow Flashes As One', desc: 'Be there when the fireflies keep one clock for a few seconds — no bug leading, no bug following.' },
  { id: 'mirage', name: "The Lake That Wasn't There", desc: 'At midday, see the mirage lake lie on the south basin, and ride close enough to learn it is only light and heat.' }
];

// ---------- Wishing stones: hidden carved stones; find and touch them ----------
const WISHING_STONES = [
  { id: 'wish1', x: -260, z: -180, hint: 'They say the high west meadow hides a stone that remembers rain.' },
  { id: 'wish2', x: 300, z: 60,   hint: 'East of the old mill, a stone drinks the morning first.' },
  { id: 'wish3', x: -60, z: -380, hint: 'Below the cliffs, where the sea wind never sleeps, a stone waits.' },
  { id: 'wish4', x: 180, z: 260,  hint: 'In the south fields, a child once buried a wish under a round stone.' },
  { id: 'wish5', x: -200, z: 220, hint: 'Deep in the Wolfwood, a stone wears a crown of moss.' }
];

// Ambient world flavor lines that occasionally appear while riding
const AMBIENT_LINES = [
  "The wind carries the smell of rain and pine.",
  "A heron lifts off the river, unhurried.",
  "Somewhere far off, a dog barks twice, then stops.",
  "The grass bends in long waves under the wind.",
  "You pass a fencepost with an old horseshoe nailed to it — luck, left for whoever needed it.",
  "Clouds race overhead, casting quick shadows over the hills.",
  "The road is empty. The sky is not."
];