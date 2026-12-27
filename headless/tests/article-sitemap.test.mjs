import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishedArticleSitemap} from '../app/lib/article-sitemap.server.ts';
const date='2026-01-01T00:00:00Z';
const node=(blog,handle,publishedAt=date)=>({handle,publishedAt,blog:{handle:blog}});
test('real blog associations, duplicate article handles and pagination',async()=>{
 const calls=[];
 const result=await publishedArticleSitemap('https://leaferservice.com',async(after)=>{
  calls.push(after);
  return after ? {nodes:[node('ratgeber-b','pflege'),node('ratgeber-a','pflege'),node('news','noch-nicht','2099-01-01T00:00:00Z')],pageInfo:{hasNextPage:false,endCursor:null}} : {nodes:[node('ratgeber-a','pflege')],pageInfo:{hasNextPage:true,endCursor:'next'}};
 });
 const xml=await result.text();
 assert.deepEqual(calls,[null,'next']);
 assert.equal(result.status,200);
 assert.equal((xml.match(/<loc>/g)||[]).length,2);
 assert.match(xml,/https:\/\/leaferservice\.com\/blogs\/ratgeber-a\/pflege/);
 assert.match(xml,/https:\/\/leaferservice\.com\/blogs\/ratgeber-b\/pflege/);
 assert.doesNotMatch(xml,/\/articles\/|noch-nicht|hreflang/);
});
test('cursor loop fails closed; no partial sitemap',async()=>{
 await assert.rejects(publishedArticleSitemap('https://leaferservice.com',async()=>({nodes:[node('blog','pflege')],pageInfo:{hasNextPage:true,endCursor:'same'}})),/cursor/);
});
test('valid empty catalogue gives empty sitemap, never a fake article URL',async()=>{
 const res=await publishedArticleSitemap('https://leaferservice.com',async()=>({nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}));
 assert.doesNotMatch(await res.text(),/<loc>/);
});
