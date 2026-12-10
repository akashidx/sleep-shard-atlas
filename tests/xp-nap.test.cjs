const {test} = require("node:test");
const assert = require("node:assert/strict");
const {calculate, minutesFromDays, minutesBetween, DAY_MINUTES:D, TICKET_MINUTES:W} = require("../xp-nap.js");

test("each uninterrupted stay has its own seven-day threshold", () => {
  assert.equal(calculate({minutes:W - 1}).xp, 525);
  assert.equal(calculate({minutes:W}).xp, 1050);
  assert.equal(calculate({minutes:W + D}).xp, 1200);
  assert.equal(calculate({minutes:6 * D}).xp + calculate({minutes:D}).xp, 525);
});
test("accumulated EXP floors to an integer; odd EXP rounds up on early return", () => {
  assert.equal(calculate({minutes:2, tickets:1}).xp, 0);
  assert.equal(calculate({minutes:3, tickets:1}).xp, 1);
  assert.equal(calculate({minutes:10}).xp, 1);
  assert.equal(calculate({minutes:29}).xp, 2);
});
test("nature increases nap EXP, the decrease does not apply on the island", () => {
  assert.equal(calculate({minutes:W, nature:"up"}).xp,1239);
  assert.equal(calculate({minutes:W, nature:"up", tickets:1}).xp,4956);
  assert.equal(calculate({minutes:W, nature:"down", tickets:1}).xp,4200);
  assert.equal(calculate({minutes:D, nature:"up"}).xp,89);
});
test("a ticket expires after one week of active time and resumes across visits", () => {
  const a = calculate({minutes:4 * D, tickets:1});
  assert.equal(a.xp, 1200);
  assert.equal(a.ticketMinutesLeft, 3 * D);
  const b = calculate({minutes:W, carryMinutes:a.ticketMinutesLeft});
  assert.equal(b.xp, 2400);
  assert.equal(b.ticketMinutesLeft, 0);
  assert.equal(calculate({minutes:10*D,tickets:1}).xp,4650);
  assert.equal(calculate({minutes:14*D,tickets:2}).xp,8400);
});
test("the one-year limit stops both EXP and spending ticket time", () => {
  const r = calculate({minutes:366*D, tickets:53});
  assert.equal(r.xp, 365*600);
  assert.equal(r.trainedMinutes, 365*D);
  assert.equal(r.ticketMinutesLeft, 6*D);
  assert.equal(r.capped,true);
});
test("continue an actual stay using the counter and the elapsed stay", () => {
  const p = {priorMinutes:3*D, priorXp:1800, nature:"normal"};
  const early = calculate({...p, minutes:0, carryMinutes:4*D});
  assert.equal(early.xp,900);
  assert.equal(early.ticketMinutesLeft,4*D);
  const full = calculate({...p, minutes:4*D, carryMinutes:4*D});
  assert.equal(full.xp,4200);
  assert.equal(full.early,false);
  assert.equal(full.ticketMinutesLeft,0);
  assert.equal(calculate({priorMinutes:365*D, priorXp:54750, minutes:D, tickets:1}).xp,54750);
  assert.equal(calculate({priorMinutes:365*D, priorXp:54750, minutes:D, tickets:1}).ticketMinutesLeft,W);
});
test("same displayed prior counter can hide different fractions, never invent a certain result", () => {
  const result = calculate({priorMinutes:2, priorXp:0, minutes:1, tickets:1});
  assert.deepEqual([result.xp,result.xpUpper],[0,1]);
  const exact = calculate({priorMinutes:3*D, priorXp:450, minutes:4*D});
  assert.deepEqual([exact.xp, exact.xpUpper], [1050, 1050]);
});
test("day entry and local timestamps support minutes, leap days, and no 4 a.m. rollover", () => {
  assert.equal(minutesFromDays("1.5"), 2160);
  assert.equal(minutesFromDays(".01"), 14);
  assert.equal(minutesFromDays(0),0);
  assert.equal(minutesBetween("2026-12-10T03:59","2026-12-10T04:01"),2);
  assert.equal(minutesBetween("2026-12-10T10:00","2026-12-17T10:00"),W);
  assert.equal(minutesBetween("2028-02-28T12:00","2028-03-01T12:00"),2*D);
});
test("reject incomplete inputs, impossible dates, reversed times, or invalid counts", () => {
  for (const d of ["", "a", "  ", -1, null, Infinity, false]) assert.throws(()=>minutesFromDays(d));
  for (const p of [{minutes:0},{minutes:-1},{minutes:1,tickets:-1},{minutes:1.5},
    {minutes:1,tickets:Infinity},{minutes:1,nature:"other"},{minutes:1,priorXp:40},
    {minutes:1,carryMinutes:-1}]) assert.throws(()=>calculate(p));
  assert.throws(()=>minutesBetween("2026-02-29T10:00","2026-03-01T10:00"));
  assert.throws(()=>minutesBetween("2026-12-12T10:00","2026-12-10T10:00"));
});
