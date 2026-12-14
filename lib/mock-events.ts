import type { EventItem } from "./types";

/**
 * Sample dataset mirroring the validated design mockup — used as the fallback
 * when the OutSavvy scrape (or official API) is unavailable at build time.
 */
export const MOCK_EVENTS: EventItem[] = [
  event("blessmass", "blessMASS!", "2026-12-05", "Sat 5 Dec · 7pm", "Old Nunshead", "FREE", "Social", true, [51.446, -0.065], "blessmass"),
  event("mascmas", "Mascmas", '2026-12-09', "Wed 9 Dec · 8pm", "Old Nunshead", "£10–£15", "Club Night", false, [51.446, -0.065], "mascmas"),
  event("fang", "FANG", '2026-12-06', "Sat 6 Dec · 10pm–4am", "Tottenham Arts Collective", "£15–£20", "Club Night", false, [51.605, -0.088], "fang"),
  event("disabled-queer-xmas", "DISABLED QUEER XMAS PARTY", '2026-12-06', "Sat 6 Dec · 2–8pm", "Triangle LGBTQ+ Cultural Centre", "PWYC–£15", "Social", true, [51.546, -0.057], "queerxmas"),
  event("club-glitch", "CLUB GLITCH — 2-Floor Queer Dance Party", '2026-12-06', "Sat 6 Dec · 9pm–3am", "The Divine", "£10", "Club Night", false, [51.532, -0.065], "glitch"),
  event("tender-riot", "TENDER RIOT: Queer Christmas Market", '2026-12-07', "Sun 7 Dec · 12–6pm", "COVEN", "FREE", "Social", true, [51.559, -0.076], "tenderriot"),
  event("queer-history-walk", "Queer History of London Walking Tour", '2026-12-07', "Sun 7 Dec · 2pm", "Clermont Hotel Charing Cross", "£20", "Workshop", false, [51.507, -0.127], "histwalk"),
  event("kissed-drag-queen", "I kissed a Drag Queen! Winter Edition", '2026-12-08', "Mon 8 Dec · 7pm", "The Divine", "PWYC–£14", "Drag", true, [51.531, -0.064], "dragqueen"),
  event("rvt-cabaret", "SUNDAY CABARET with Martha D'Arthur", '2026-12-07', "Sun 7 Dec · 8pm", "Royal Vauxhall Tavern", "£8", "Drag", false, [51.495, -0.112], "rvt"),
  event("restorative-yoga", "Winter Wind Down: Restorative Yoga", '2026-12-07', "Sun 7 Dec · 6pm", "Kin Wellbeing Studio", "PWYC–£15", "Workshop", true, [51.524, -0.088], "yoga"),
  event("back-to-pump", "Back To Pump", '2026-12-07', "Sun 7 Dec · 4pm–late", "The Ministry, Borough", "£10", "Club Night", false, [51.503, -0.096], "pump"),
  event("sapphic-gameshow", "The Sapphic Sunday Gameshow @ She Soho", '2026-12-07', "Sun 7 Dec · 6pm", "She Soho", "FREE", "Social", true, [51.513, -0.136], "sapphic"),
  event("kushty-rave", "KUSHTY XXXMAS RAVE", '2026-12-12', "Fri 12 Dec · 10pm–4am", "Low Profile Studios Loft", "£11–£18.50", "Club Night", false, [51.519, -0.099], "kushty"),
  event("queer-wine-club", "Queer Wine Club: Xmas Reloaded", '2026-12-10', "Wed 10 Dec · 7pm", "Uncorked", "£15", "Social", false, [51.516, -0.11], "wineclub"),
  event("strut-line-dancing", "STRUT x THE BODY Queer Line Dancing", '2026-12-09', "Tue 9 Dec · 7pm", "Colour Factory", "£9–£15", "Workshop", false, [51.554, -0.051], "strut"),
  event("humbug-cabaret", "HUMBUG! Muppet Christmas Carol Cabaret", '2026-12-10', "Wed 10 Dec · 8pm", "The Clapham Grand", "£5–£76", "Drag", false, [51.464, -0.137], "humbug"),
  event("vinyl-bitch", "Vinyl Bitch Open Decks", '2026-12-15', "Mon 15 Dec · 8pm", "Dalston Superstore", "FREE", "Social", true, [51.547, -0.072], "vinyl"),
  event("spit-spitmas", "SPIT: SPITMAS", '2026-12-11', "Thu 11 Dec · 9pm", "Dalston Superstore", "£7–£10", "Club Night", false, [51.547, -0.072], "spit"),
  event("transmissions-veneno", "TRANSMISSIONS: Veneno screening", '2026-12-16', "Wed 16 Dec · 7:30pm", "Dalston Superstore", "PWYC–£5", "Social", true, [51.547, -0.072], "veneno"),
  event("pirates-panto", "Pirates of the Carabiner: Adult Panto", '2026-12-17', "Wed 17 Dec · 7:30pm", "Two Brewers", "£16–£22.50", "Drag", false, [51.412, -0.19], "panto"),
  event("trough-fundraiser", "TROUGH 06 | Sudan Fundraiser", '2026-12-19', "Fri 19 Dec · 7:30pm–4am", "Avalon Café", "£6.50–£17", "Charity", false, [51.49, -0.123], "trough"),
];

/** Small factory keeping the literal list above readable. */
function event(
  id: string,
  title: string,
  date: string,
  dateLabel: string,
  venue: string,
  priceLabel: string,
  category: EventItem["category"],
  isFree: boolean,
  ll: [number, number],
  imageSeed: string,
): EventItem {
  const [minPrice, maxPrice] = parsePrice(priceLabel, isFree);
  return {
    id,
    title,
    url: `https://www.outsavvy.com/event/${id}`,
    category,
    dateLabel,
    date,
    venue,
    city: "London",
    lat: ll[0],
    lng: ll[1],
    priceLabel,
    isFree,
    minPrice,
    maxPrice,
    imageUrl: `https://picsum.photos/seed/${imageSeed}/500/280`,
  };
}

function parsePrice(priceLabel: string, isFree: boolean): [number, number] {
  if (isFree) return [0, 0];
  const amounts = [...priceLabel.matchAll(/£\s*(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1]));
  if (/PWYC/i.test(priceLabel) && amounts.length > 0) amounts.unshift(0);
  if (amounts.length === 0) return [0, 0];
  return [Math.min(...amounts), Math.max(...amounts)];
}
