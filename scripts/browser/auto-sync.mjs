import assert from "node:assert/strict";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright";
import { waitForAuthenticatedSession } from "./lib/auth-session-ready.mjs";
const baseUrl = process.env.TEST_BASE_URL || "http://localhost:3100";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(baseUrl).hostname))
  throw new Error("账号同步检查只允许本地开发地址");

// Playwright treats a returned Promise as truthy before it resolves. Poll the
// evaluated boolean here so a pending HTTP read cannot satisfy this boundary.
async function waitForAsync(page,predicate,arg,options={}) {
  const deadline=Date.now()+(options.timeout??30000);
  for(;;){if(await page.evaluate(predicate,arg))return;assert.ok(Date.now()<deadline,'Server snapshot did not reach the expected saved facts');await new Promise(resolve=>setTimeout(resolve,options.polling??500));}
}
await (async () => {
  const b = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    headless: true,
  });
  let diagnosticPages = [];
  const syncTrace = [];
  try {
    const username = `sync_${Date.now()}`,
      password = randomBytes(16).toString("hex");
    const a = await b.newContext({ viewport: { width: 390, height: 844 } }),
      c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const auth = await a.request.post(`${baseUrl}/api/auth/sign-up/email`, {
      data: {
        username,
        name: username,
        password,
        email: `${username}@learn.invalid`,
      },
    });
    assert.ok(auth.ok(), await auth.text());
    const account = (await auth.json()).user.id;
    await c.request.post(`${baseUrl}/api/auth/sign-in/username`, {
      data: { username, password },
    });
    const p = await a.newPage(),
      q = await c.newPage();
    diagnosticPages = [p,q];
    for(const [index,page] of diagnosticPages.entries())page.on('response',async response=>{if(new URL(response.url()).pathname!=='/api/learning-backup')return;try{const json=await response.json();syncTrace.push({page:index,method:response.request().method(),status:response.status(),revision:json.revision,account:json.accountId,grammar:json.data?.['english-learning-v1']??null});}catch{}});
    await waitForAuthenticatedSession(a.request, baseUrl, account);
    await waitForAuthenticatedSession(c.request, baseUrl, account);
    for (const page of [p, q]) {
      await page.goto(baseUrl);
      await page.evaluate(
        (id) => localStorage.setItem("english-local-owner-v1", id),
        account,
      );
      await page.reload();
    }
    async function word(page, key) {
      await page.evaluate((key) => {
        const data = JSON.parse(
          localStorage.getItem("english-vocabulary-v1") || "{}",
        );
        data[key] = {
          status: "checked",
          at: new Date().toISOString(),
          level: 1,
        };
        localStorage.setItem("english-vocabulary-v1", JSON.stringify(data));
        window.dispatchEvent(new Event("english-learning-change"));
      }, key);
    }
    await word(p, "join");
    await p
      .getByRole("status")
      .filter({ hasText: "学习进度已自动同步" })
      .waitFor();
    await word(q, "team");
    await q
      .getByRole("status")
      .filter({ hasText: "学习进度已自动同步" })
      .waitFor();
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("english-vocabulary-v1") || "{}").team,
    );
    await q.evaluate(() => window.dispatchEvent(new Event("online")));
    await q.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("english-vocabulary-v1") || "{}").join,
    );
    for (const page of [p, q]) {
      const data = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("english-vocabulary-v1")),
      );
      assert.ok(data.join && data.team);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
    }
    await p
      .getByRole("button", { name: "开始今天的学习", exact: true })
      .click();
    await word(q, "hope");
    await q
      .getByRole("status")
      .filter({ hasText: "学习进度已自动同步" })
      .waitFor();
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p
      .getByRole("status")
      .filter({ hasText: "本次学习结束后合并" })
      .waitFor();
    assert.equal(
      (
        await p.evaluate(() =>
          JSON.parse(localStorage.getItem("english-vocabulary-v1")),
        )
      ).hope,
      undefined,
    );
    await p.getByRole("button", { name: "结束本次学习", exact: true }).click();
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("english-vocabulary-v1") || "{}").hope,
    );
    await a.setOffline(true);
    await word(p, "like");
    await p.getByRole("status").filter({ hasText: "联网后自动同步" }).waitFor();
    await a.setOffline(false);
    await p
      .getByRole("status")
      .filter({ hasText: "学习进度已自动同步" })
      .waitFor();
    const server = await (
      await a.request.get(`${baseUrl}/api/learning-backup`)
    ).json();
    assert.ok(JSON.parse(server.data["english-vocabulary-v1"]).like);
    const pc = p.getByRole("region", { name: "先补单词" });
    const qc = q.getByRole("region", { name: "先补单词" });
    await pc.getByRole("button", { name: "开始词卡学习" }).click();
    await pc.getByRole("heading", { name: "mother", exact: true }).waitFor();
    await pc.getByRole("button", { name: "读一遍，继续" }).click();
    await pc.getByText("已记录学过。隔天再独立检查，不急着记牢。", { exact: true }).waitFor();
    await pc.getByRole("button", { name: "返回今日学习" }).click();
    await p.getByRole("status").filter({ hasText: "学习进度已自动同步" }).waitFor();
    await q.evaluate(() => window.dispatchEvent(new Event("online")));
    await q.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("english-wordbank-v1") || '{"entries":{}}').entries).length === 1);
    await pc.getByRole("button", { name: "开始词卡学习" }).click();
    await qc.getByRole("button", { name: "开始词卡学习" }).click();
    await qc.getByRole("heading", { name: "father", exact: true }).waitFor();
    await qc.getByRole("button", { name: "读一遍，继续" }).click();
    await qc.getByText("已记录学过。隔天再独立检查，不急着记牢。", { exact: true }).waitFor();
    await qc.getByRole("button", { name: "返回今日学习" }).click();
    await q.getByRole("status").filter({ hasText: "学习进度已自动同步" }).waitFor();
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.getByRole("status").filter({ hasText: "本次学习结束后合并" }).waitFor();
    assert.equal(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("english-wordbank-v1")).entries).length), 1);
    await pc.getByRole("button", { name: "返回今日学习" }).click();
    await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("english-wordbank-v1")).entries).length === 2);
    await p.evaluate(() => {
      localStorage.setItem("english-passages-v1", JSON.stringify({ version: 1, progress: { "whose-bags": { listened: [], followed: [], recalled: {}, transfer: true, transferHelpUsed: true, updatedAt: new Date().toISOString(), dueAt: null } } }));
      window.dispatchEvent(new Event("english-learning-change"));
    });
    await waitForAsync(p,async () => {
      const response = await fetch("/api/learning-backup");
      if (!response.ok) return false;
      const value = await response.json();
      return JSON.parse(value.data?.["english-passages-v1"] || '{"progress":{}}').progress["whose-bags"]?.transferHelpUsed === true;
    }, undefined, { polling: 500 });
    await q.evaluate(() => window.dispatchEvent(new Event("online")));
    await q.waitForFunction(() => JSON.parse(localStorage.getItem("english-passages-v1") || '{"progress":{}}').progress["whose-bags"]?.transferHelpUsed === true);
    const savedTransfer = await (await a.request.get(`${baseUrl}/api/learning-backup`)).json();
    const invalidTransfer = JSON.parse(savedTransfer.data["english-passages-v1"]);
    invalidTransfer.progress["whose-bags"].transferHelpUsed = "true";
    const rejectedTransfer = await a.request.put(`${baseUrl}/api/learning-backup`, {
      headers: { Origin: new URL(baseUrl).origin },
      data: { revision: savedTransfer.revision, expectedScope: savedTransfer.scope, data: { ...savedTransfer.data, "english-passages-v1": JSON.stringify(invalidTransfer) } },
    });
    assert.equal(rejectedTransfer.status(), 400);
    // Exercise real UI-produced question versions through authenticated merge.
    const grammarLessons=JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json','utf8'));
    const beLesson=grammarLessons.find(lesson=>lesson.id==='be-verbs'),nounLesson=grammarLessons.find(lesson=>lesson.id==='noun-number');
    async function openGrammar(page,lesson){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill(lesson.title);await page.locator('.map article').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})}).getByRole('button').click();}
    async function finishGrammar(page,lesson){for(const [index,question]of lesson.practice.entries()){await page.getByLabel(question.choices[question.answer],{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:index===lesson.practice.length-1?'查看学习结果':'继续下一题',exact:true}).click();}}
    await openGrammar(p,beLesson);await openGrammar(q,nounLesson);await finishGrammar(p,beLesson);
    await waitForAsync(p,async()=>{const response=await fetch('/api/learning-backup');if(!response.ok)return false;const saved=await response.json();return JSON.parse(saved.data?.['english-learning-v1']||'{"attempts":[]}').attempts.some(attempt=>attempt.lessonId==='be-verbs');},undefined,{polling:500});
    await q.evaluate(()=>window.dispatchEvent(new Event('online')));await q.getByRole('status').filter({hasText:'本次学习结束后合并'}).waitFor();assert.equal(await q.evaluate(()=>localStorage.getItem('english-learning-v1')),null);
    await finishGrammar(q,nounLesson);await q.getByRole('button',{name:'回到学习地图',exact:true}).click();
    await q.waitForFunction(()=>JSON.parse(localStorage.getItem('english-learning-v1')||'{"attempts":[]}').attempts.length===2);
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));await p.getByRole('status').filter({hasText:'本次学习结束后合并'}).waitFor();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')).attempts.length),1);
    await p.getByRole('button',{name:'回到学习地图',exact:true}).click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('english-learning-v1')||'{"attempts":[]}').attempts.length===2);
    for(const page of[p,q]){const grammar=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(Object.keys(grammar.questionVersions).length,4);assert.ok(grammar.attempts.every(attempt=>attempt.responses.length===2&&attempt.responses.every(row=>grammar.questionVersions[row[1]])));}
    const sharedGrammar=await(await a.request.get(`${baseUrl}/api/learning-backup`)).json();assert.equal(JSON.parse(sharedGrammar.data['english-learning-v1']).attempts.length,2);
    // Both devices independently annotate real UI-produced answers while offline.
    const originalGrammar=JSON.parse(sharedGrammar.data['english-learning-v1']);
    await a.setOffline(true);await c.setOffline(true);
    async function rate(page,lesson,label){
      await page.getByRole('button',{name:'我的进步',exact:true}).click();
      const entry=page.locator('.grammar-attempt').filter({hasText:lesson.title});
      await entry.getByText('查看逐题记录 · 2/2 题',{exact:true}).click();
      const response=entry.locator('.grammar-response').first();
      await response.getByText('可选：回想当时有把握吗？',{exact:true}).click();
      await response.getByRole('button',{name:label,exact:true}).click();
      await response.getByText('自评已保存',{exact:true}).waitFor();
    }
    await rate(p,beLesson,'主要靠猜');await rate(q,nounLesson,'有把握');
    for(const page of[p,q]){const grammar=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(grammar.reviewConfidence.length,1);assert.deepEqual(grammar.attempts,originalGrammar.attempts);assert.deepEqual(grammar.progress,originalGrammar.progress);}
    await a.setOffline(false);await c.setOffline(false);
    for(const page of[p,q])await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    for(const page of[p,q])await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-learning-v1')).reviewConfidence?.length===2,undefined,{timeout:60000});
    const finalBackup=await(await a.request.get(`${baseUrl}/api/learning-backup`)).json();
    const finalGrammar=JSON.parse(finalBackup.data['english-learning-v1']);
    assert.equal(finalGrammar.reviewConfidence.length,2);assert.deepEqual(finalGrammar.attempts,originalGrammar.attempts);assert.deepEqual(finalGrammar.progress,originalGrammar.progress);assert.deepEqual(finalGrammar.questionVersions,originalGrammar.questionVersions);
    assert.deepEqual(finalGrammar.reviewConfidence.map(event=>event[4]).sort(),[0,2]);
    for(const page of[p,q]){const grammar=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.deepEqual(grammar,finalGrammar);}
    console.log(
      "自动同步通过：双设备独立新增合并、任务中延后合并、手机无溢出、离线保存与重连上传、词卡与换词提示；真实专项逐题记录与版本字典合并；两端离线回顾自评恢复网络后合并，原答案、分数、阶段与题目版本不变",
    );
  } catch(error) {
    for(const [index,page] of diagnosticPages.entries())if(!page.isClosed()){
      await page.screenshot({path:`tmp/browser/auto-sync-failure-${index}.png`,fullPage:true});
      fs.writeFileSync(`tmp/browser/auto-sync-failure-${index}.json`,JSON.stringify({text:await page.locator('body').innerText(),owner:await page.evaluate(()=>localStorage.getItem('english-local-owner-v1')),grammar:await page.evaluate(()=>localStorage.getItem('english-learning-v1')),base:await page.evaluate(()=>localStorage.getItem('english-sync-base:'+localStorage.getItem('english-local-owner-v1'))),trace:syncTrace},null,2));
    }
    throw error;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
