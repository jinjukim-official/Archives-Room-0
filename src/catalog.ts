import type {Chapter} from './model.js';
import {prologue} from './chapter0.js';
import {chapter1} from './chapter1.js';
import {chapter2} from './chapter2.js';
import {chapter3} from './chapter3.js';
import {chapter4} from './chapter4.js';
import {chapter5} from './chapter5.js';
import {chapter6} from './chapter6.js';
import {chapter7} from './chapter7.js';
import {chapter8} from './chapter8.js';
import {withEndingRoutes} from './ending-routes.js';
const auditAttachments=new Set(['p-a','p-b','p-exit','p-chat','p-approval','p-check',
  'incident-a','incident-b','incident-c','i-payroll','i-stop','i-outage','i-deletion','death-audit','death-trigger','death-policy']);
export const chapters:Chapter[] = [prologue,chapter1,chapter2,chapter3,chapter4,chapter5,chapter6,chapter7,chapter8]
  .map(withEndingRoutes)
  .map(chapter=>({...chapter,documents:chapter.documents.map(doc=>auditAttachments.has(doc.id)
    ? {...doc,afterRelease:s=>s.flags.evidence_preserved}
    : doc)}));
