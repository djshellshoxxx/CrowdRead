import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {cleanBuildRevision} from "../tools/build-revision.mjs";
test("checkout revision is available only for a clean Git project root",()=>{
  const dir=mkdtempSync(join(tmpdir(),"cr-build-rev-"));
  const git=(...args)=>execFileSync("git",args,{cwd:dir,encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();
  try{
    assert.equal(cleanBuildRevision(dir),null);
    git("init","-q");assert.equal(cleanBuildRevision(dir),null);
    writeFileSync(join(dir,"source.txt"),"original");
    writeFileSync(join(dir,".gitignore"),"dist/\n");
    git("add",".");git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgsign=false","commit","-qm","fixture");
    const head=git("rev-parse","HEAD");assert.match(head,/^[a-f0-9]{40}$/);assert.equal(cleanBuildRevision(dir),head);
    mkdirSync(join(dir,"dist"));writeFileSync(join(dir,"dist","built.js"),"generated");
    assert.equal(cleanBuildRevision(dir),head);assert.equal(cleanBuildRevision(join(dir,"dist")),null);
    writeFileSync(join(dir,"untracked.txt"),"untracked");assert.equal(cleanBuildRevision(dir),null);
    rmSync(join(dir,"untracked.txt"));writeFileSync(join(dir,"source.txt"),"changed");assert.equal(cleanBuildRevision(dir),null);
    git("add","source.txt");assert.equal(cleanBuildRevision(dir),null);
    git("-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgsign=false","commit","-qm","next");
    assert.notEqual(git("rev-parse","HEAD"),head);assert.equal(cleanBuildRevision(dir),git("rev-parse","HEAD"));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
