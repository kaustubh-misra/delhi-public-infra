/*
 * Story steps for the scrolling home page. Edit freely — no map code lives here.
 *
 * Each step:
 *   id                unique slug (used for the step's HTML id)
 *   title             heading shown on the step card
 *   text              body text (plain text; blank lines start new paragraphs)
 *   center            [longitude, latitude] the map flies to
 *   zoom              MapLibre zoom level (~11 = whole city, ~14 = a neighbourhood, ~16 = one site)
 *   year              the map shows monuments built by this year (and not yet lost)
 *   highlight_empire  one empire name or a list; other monuments fade to 20% opacity.
 *                     Names must match data/empires.json exactly.
 *   city              optional: name of a polygon in data/cities.geojson to shade, or null.
 *                     All current outlines are rough placeholders, so every step leaves this null.
 *   todo              true while the text is placeholder — shows a "Draft" tag on the card.
 *
 * Step text comes from "Delhi website writeup.docx" (Writeups for each story).
 */
window.STORY = [
  {
    id: "maurya-gupta",
    title: "Mauryan and Gupta traces",
    text: "Delhi's oldest public inscriptions are from the ancient world. An Ashokan rock edict on a hillside in the south announces imperial edicts to passers-by, and two Ashokan pillars, carried to Delhi by Firoz Shah Tughlaq in the 14th century, still stand in Kotla Firoz Shah and on the Ridge. The Iron Pillar, a Gupta-era marvel of metallurgy, now stands inside the Qutb complex.\n\nBy this time, Delhi is still an arid, largely deserted place next to a shallow Yamuna. Kannauj and Ajmer are bigger cities nearby.",
    center: [77.222, 28.600],
    zoom: 11.2,
    year: 550,
    highlight_empire: ["Maurya", "Gupta"],
    city: null,
    todo: false,
  },
  {
    id: "tomar-chauhan",
    title: "Tomars and Chauhans",
    text: "In the 11th century the Tomars built Lal Kot, the first walled citadel of Delhi, in the rocky hills of Mehrauli. Vigraharaja IV Chauhan annexed Delhi from the Tomars around 1151–1164, turning the Tomars into vassals before Prithviraj Chauhan inherited it and built Qila Rai Pithora as a forward military garrison against Ghurid raids from Afghanistan, with rubble ramparts, ramps and gates whose fragments survive today in Sanjay Van.",
    center: [77.193, 28.524],
    zoom: 14.2,
    year: 1192,
    highlight_empire: ["Tomar", "Chauhan"],
    city: null,
    todo: false,
  },
  {
    id: "sultanate-cities",
    title: "The Sultanate Cities",
    text: "Qutb-ud-din Aibak inherited Delhi in 1206, and made it the permanent capital of the Delhi Sultanate. Between 1206 and 1414 the Delhi Sultans poured vast treasuries into building city after city: Siri under the Khaljis, then Tughlaqabad, Jahanpanah, which joined the older cities with a wall, and Firozabad on the Yamuna, largely to defend north India against repeated Mongol invasions.\n\nWith them came the public works of a capital: reservoirs, stepwells, congregational mosques and bridges. Once the water scarcity of Delhi is solved through massive step-wells, reservoirs & canals, Delhi grows as a city.\n\nHere, we can see the growth of structures along the Yamuna river, a pattern which will continue to hold.",
    center: [77.225, 28.572],
    zoom: 11.9,
    year: 1414,
    highlight_empire: ["Delhi Sultanate Mamluk", "Khaliji", "Tughlaq"],
    city: null,
    todo: false,
  },
  {
    id: "lodi-suri",
    title: "Lodi and Suri: Lodi Garden and Purana Qila",
    text: "Between 1414 and 1555, Delhi’s mobility and transit networks evolved from decentralized local pathways into the backbone of a continental highway system. It shifted away from walled fortresses toward open, multi-nodal suburbs connected by local roads & bridges while Sikandar Lodi’s move to Agra turned the Delhi–Agra corridor into North India’s busiest artery. Sher Shah Suri revolutionized long-distance transit by making Delhi the hub of the rebuilt Grand Trunk Road (Sadak-i-Azam), lining it with 1,700 fortified sarais, a rapid horse-relay postal network (dak chowki), and a unified silver Rupiya free of internal transit tolls.\n\nSocial and religious commons became markedly more decentralized as Lodi nobles dotted Delhi with open garden-tombs, stepwells, and neighborhood mosques. Alongside pluralistic Chishti Sufi dargahs, the flourishing Bhakti-Sant movement and multi-faith sarais, Delhi fostered an everyday civic sphere that laid the groundwork for Mughal composite culture.",
    center: [77.233, 28.601],
    zoom: 13.7,
    year: 1556,
    highlight_empire: ["Lodi", "Suri"],
    city: null,
    todo: false,
  },
  {
    id: "shahjahanabad",
    title: "Mughal Shahjahanabad",
    text: "Under the Mughals, especially after Shah Jahan built Shahjahanabad in 1639, Delhi transformed from a fortified garrison into a planned imperial capital of roughly half a million people. Its economy boomed as an inland consumption and overland trade hub anchored by Chandni Chowk, while reopened canals fed an extensive network of Charbagh gardens.\n\nDelhi also grew as a civic centre, through scholarly centers in the madrasa network alongside Maharaja Sawai Jai Singh’s astronomical observatory at Jantar Mantar Public spaces like the Jama Masjid steps, pluralistic Sufi dargahs, coffeehouses, and Urdu mushairas fostered a vibrant, shared urban public sphere across religious lines.",
    center: [77.234, 28.654],
    zoom: 13.9,
    year: 1707,
    highlight_empire: "Early Mughal",
    city: null,
    todo: false,
  },
  {
    id: "british-ridge",
    title: "British Delhi: A Segregated Dual City",
    text: "Between 1803 and 1947, the British reshaped Delhi into a segregated dual city, pairing an overcrowded, under-funded \"Old City\" (Shahjahanabad) with spacious, modern colonial enclaves in Civil Lines and Lutyens’ New Delhi. The British introduced piped water (Chandrawal Waterworks), underground sewerage, hospitals like St. Stephen’s and Irwin, electric street lighting, tramways, and Old Delhi Railway Station, though modern sanitation was overwhelmingly concentrated in European and bureaucratic zones. In 1857 the Ridge north of the walled city became the British siege line.\n\nThe British overhauled Delhi’s public spaces and commemorative landscape to project imperial authority by redesigning Mughal gardens like Begum ka Bagh, Roshanara, and Qudsia were redesigned into English-style lawns, cricket grounds, and civic squares like Queen’s Garden and Connaught Place, framed by sweeping ceremonial avenues along Kingsway. Rather than royal tombs, the British stamped the city with secular monuments and segregated cemeteries.",
    center: [77.219, 28.672],
    zoom: 14.1,
    year: 1803,
    highlight_empire: "British",
    city: null,
    todo: false,
  },
];
