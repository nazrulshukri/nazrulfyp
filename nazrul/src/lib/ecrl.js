// ECRL (East Coast Rail Link) starting Economy fares from Gombak, one way, in
// RM. These are the announced fares as reported by news and travel sites in
// late 2026. ECRL has no public price API, so check ticket.ecrl.com.my for
// today's fare. The Express train only stops at four stations.
export const ECRL_CHECKED = "25 Dec 2026";
export const ECRL_TICKETS = "https://ticket.ecrl.com.my";
export const ECRL_FARES = [
  ["Bentong", 24], ["Temerloh", 35], ["Maran", 42], ["Paya Besar", 55], ["KotaSAS (Kuantan)", 60, 68], ["Kuantan Port City", 62], ["Cherating", 67],
  ["Chukai", 69], ["Kemasik", 75], ["Dungun", 82], ["Kuala Terengganu", 95, 110], ["Bandar Permaisuri", 107], ["Jerteh", 114], ["Pasir Puteh", 118],
  ["Kota Bharu", 125, 147],
].map(([to, transit, express]) => ({ to, transit, express }));
