const fs = require("fs");
const base = "C:/Users/nguye/.gemini/antigravity/brain/";
const scratch = base + "78ad3609-715d-4afc-8436-dbf121b6ba15/scratch/";
// 1) extras from subagent transcripts
const extras = {};
for (const id of ["6278e58f-2c16-4c02-981e-cae2fb71fdd9","498d319a-537b-45ee-bae7-375682dbc454","fcbdb0c1-a2bf-4377-8834-525c2de42666"]) {
  const lines = fs.readFileSync(base+id+"/.system_generated/logs/transcript_full.jsonl","utf8").split("\n").filter(Boolean);
  let found=null;
  for (const l of lines) { let o; try{o=JSON.parse(l);}catch{continue;}
    const txt = JSON.stringify(o); if(!txt.includes("workbookExercises")) continue;
    const strs=[]; (function w(x){ if(typeof x==="string"){ strs.push(x); if(x.startsWith("{")||x.startsWith("[")){try{w(JSON.parse(x));}catch{}} } else if(x&&typeof x==="object") Object.values(x).forEach(w); })(o);
    for (const c of strs) { const m = c.match(/```json\s*([\s\S]*?)```/); if (m && m[1].includes("workbookExercises")) { try { found = JSON.parse(m[1]); } catch(e){} } }
  }
  if(!found) throw new Error("no extras "+id);
  Object.assign(extras, found);
}
console.log("extras lessons:", Object.keys(extras).length);
// 2) original answers
const ANS = {
1:["Cảm ơn","们","不客气！"],
2:["什么","没关系","Cũng"],
3:["B","E","A","C"],
4:["哥哥","Nhà bạn có mấy người?","Không có","Nhà bạn có mấy người"],
5:["Hôm nay ngày 8 tháng 9","Tan làm","Tôi biết làm mì và sủi cảo"],
6:["超市","Mua đồ","Đi bằng xe taxi"],
7:["Buổi chiều","Xem","4 giờ rưỡi (4 giờ 30 phút)"],
8:["Dưới bàn","Trước hiệu sách của trường","Bác sĩ"],
9:["Phía trước","Đọc sách","Biểu thị số thứ tự"],
10:["Rẻ","件 (Chiếc/cái)","Táo ba tệ rưỡi một cân"],
11:["Nhà hàng","Hành động đang diễn ra","起床"],
12:["Lạnh","Cảm thấy","Bị ốm"],
13:["Có thể, được (cho phép làm gì)","Bữa sáng","Một cốc trà"],
14:["Tàu hỏa","Nói chuyện","Sang năm"],
15:["Năm ngoái","Thời gian (giờ)","Đón"]};
const maps = JSON.parse(fs.readFileSync(scratch+"audio_map.json","utf8"));
const arr = JSON.parse(fs.readFileSync("e:/HSK ladder/.playwright-mcp/all-15-lessons.json","utf8"));
const loc = u => u ? (maps[u] || u) : null;
const TB = [15,19,24,32,41,49,59,68,75,84,92,100,109,117,126]; // textbook start pages placeholder, refined below
const out = [];
for (const it of arr) {
  const d = it.extracted.data, n = it.index;
  const mc = d.exercises.filter(e=>e.type==="multiple_choice");
  const answers = ANS[n];
  const quiz = mc.map((e,i)=>{
    const opts = e.options; let a = answers[i];
    let correct = opts.find(o=>o===a) || opts.find(o=>o.startsWith(a+".")) ;
    if(!correct) throw new Error("no ans L"+n+" q"+i);
    return {id:e.id, question:e.question, options:opts, correctAnswer:correct};
  });
  (extras[n]?.workbookExercises||[]).forEach((w,i)=>{
    if(!w.options.includes(w.correctAnswer)) throw new Error("bad extra "+n+" "+i);
    quiz.push({id:`wb-${n}-${i}`, question:w.question, options:w.options, correctAnswer:w.correctAnswer, source:"workbook"});
  });
  const typing = d.exercises.filter(e=>e.type==="typing_lesson").map(e=>({id:e.id, question:e.question, lessonTextId:e.lesson_text_id}));
  out.push({
    no:n, id:it.id, title:d.lesson.title,
    fullAudioUrl: loc(d.lesson.full_audio_url),
    grammar: d.lesson.grammar_points,
    texts: d.lessonTexts.map(t=>({id:t.id,speaker:t.speaker,hanzi:t.content_hanzi,pinyin:t.content_pinyin,vi:t.content_translation,audio:loc(t.audio_url),
      sentences:t.sentences.map(s=>({id:s.id,hanzi:s.sentence_hanzi,pinyin:s.sentence_pinyin,vi:s.sentence_translation,audio:loc(s.audio_url)}))})),
    vocab: d.vocabulary.map(v=>({id:v.id,hanzi:v.hanzi,pinyin:v.pinyin,hanViet:v.han_viet,meaning:v.meaning_vi,type:v.word_type,exHanzi:v.example_sentence,exPinyin:v.example_pinyin,exVi:v.example_translation,audio:loc(v.audio_url)})),
    quiz, typing,
    dialogue: d.dialoguePrompts.map(p=>({id:p.id,type:p.turn_type,hanzi:p.prompt_hanzi,pinyin:p.prompt_pinyin,vi:p.prompt_translation,audio:loc(p.audio_url)})),
    videos: d.videos.map(v=>({id:v.id,title:v.title,youtubeId:v.youtube_id})),
    notes: extras[n]?.extendedNotes||[],
  });
}
fs.writeFileSync("e:/HSK ladder/data/lessons.json", JSON.stringify(out));
console.log("OK lessons", out.length, "quiz counts", out.map(l=>l.quiz.length).join(","));
const missing = JSON.stringify(out).match(/https:\/\/[^"]+\.mp3[^"]*/g)||[]; console.log("remote mp3 left:", missing.length);

