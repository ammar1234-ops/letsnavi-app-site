const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const socialPath = path.join(__dirname, '..', 'social.js');
const src = fs.readFileSync(socialPath, 'utf8');

test('comments sheet supports threaded replies with Reply button and replying banner', () => {
  assert.match(src, /orderCommentsWithReplies/);
  assert.match(src, /data-reply=/);
  assert.match(src, /nvs-replying/);
  assert.match(src, /data-cancel-reply/);
  assert.match(src, /nvs-row\$\{isReply \? ' nvs-reply' : ''\}/);
});
