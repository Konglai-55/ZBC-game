import assert from "node:assert/strict";
import { matchTotp } from "../lib/totp.ts";
import { gameVideoSource } from "../lib/game-video.ts";
import { byPublication, carouselSelection, gameDateLabel, rankGames, relativeDate, updatePeriods, recommendations, discoveryPage, isGameWithin10G, searchGamesFrom, weeklySelection } from "../lib/catalog.ts";

assert.equal(matchTotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ","287082",59000),1);
assert.equal(matchTotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ","xxxxxx",59000),-1);
assert.deepEqual(updatePeriods(new Date("2026-11-01T16:00:00Z")), { today:"2026-11-02",week:"2026-11-02",month:"2026-11-01" });
assert.equal(relativeDate("2026-11-27"),"11月27日");
assert.equal(relativeDate("2026-11-27","2026-11-27T00:00:00Z",Date.parse("2026-11-27T01:30:00Z")),"1小时前");
for (const size of ["10G", "10 GB", "9.95 GiB", "10240 MB", "９．５ＧＢ", "512MB"]) {
  assert.equal(isGameWithin10G(size), true, size);
}
for (const size of ["10.01G", "10241 MB", "1 TB", "50", "", "0 GB", "8GB + 4GB"]) {
  assert.equal(isGameWithin10G(size), false, size);
}
const game = { slug:"a",platform:"pc",series:"X",category:"RPG",genre:"回合制",views:1,updated:"2026-11-27",downloads:["private"],description:["long"] };
const games = [game,{ ...game,slug:"b",series:"",views:300 },{ ...game,slug:"c",category:"动作",genre:"射击" },{ ...game,slug:"d",category:"动作",genre:"射击",series:"" }];
const onimusha = { ...game, title: "鬼武者：剑之道", englishTitle: "Onimusha: Way of the Sword", tagline: "魔幻冒险" };
const unrelated = { ...game, title: "鬼武者", englishTitle: "剑之道" };
const searchFixture = [onimusha, unrelated];
for (const query of ["鬼武者剑之道", "鬼武者:剑之道", "鬼武者-剑之道", "ＯＮＩＭＵＳＨＡ way of the sword", "onimushawayofthesword", "魔幻冒险"]) {
  assert.deepEqual(searchGamesFrom(searchFixture, query), [onimusha], query);
}
assert.deepEqual(searchGamesFrom([onimusha], "鬼武者　剑之道"), [onimusha]);
assert.deepEqual(searchGamesFrom([unrelated], "鬼武者 剑之道"), [unrelated]);
assert.equal(searchGamesFrom(searchFixture, " "), searchFixture);
assert.deepEqual(searchGamesFrom(searchFixture, "： - "), []);
assert.deepEqual(searchGamesFrom(searchFixture, "鬼武者光之道"), []);
assert.deepEqual(recommendations(game,games).map(row=>row.slug),["c","b"]);
const page = discoveryPage(games,"pc","hot",99);
assert.equal(page.page,1);
assert.equal(page.items[0].slug,"b");
assert.ok(!("downloads" in page.items[0]));
const today = new Date("2026-12-01T16:30:00Z");
assert.equal(gameDateLabel("2026-11-25", undefined, today), "7 天前");
assert.equal(gameDateLabel("2026-11-24", undefined, today), "2026-11-24");
const ranked = Array.from({ length: 55 }, (_, index) => ({
  ...game, slug: `item-${index}`, views: 55 - index, publishedAt: new Date(index * 1000).toISOString(),
  pinned: index === 54,
}));
assert.equal([...ranked].sort(byPublication)[0].slug, "item-54");
assert.equal(weeklySelection(ranked, 12).hot[0].slug, "item-54");
assert.equal(rankGames(ranked, { "item-54": 9000 })[0].slug, "item-54");
const featured = carouselSelection(ranked, Object.fromEntries(ranked.map(item => [item.slug, item.views])));
assert.equal(new Set(featured.map(item => item.slug)).size, 7);
assert.ok(featured.every(item => item.views >= 6));
assert.deepEqual(gameVideoSource("/media/uploads/pc405/pc405-video-test.mp4"), { src: "/media/uploads/pc405/pc405-video-test.mp4" });
assert.deepEqual(gameVideoSource("https://example.com/trailer.mp4?version=2"), { src: "https://example.com/trailer.mp4?version=2" });
assert.deepEqual(gameVideoSource("https://www.bilibili.com/video/BV1B7411m7LV/?p=2"), { src: "https://player.bilibili.com/player.html?autoplay=0&bvid=BV1B7411m7LV&p=2", embed: true });
for (const link of ["", "http://example.com/example.mp4", "javascript:alert(1)", "https://www.bilibili.com.example/video/BV1B7411m7LV/", "/media/uploads/pc405/../test.mp4"]) {
  assert.equal(gameVideoSource(link), undefined, link);
}
console.log("PASS catalog, relative dates, Shanghai calendar and TOTP");
