import {governanceDefaults, DocumentLibrary, Announcements, ComplianceView, EvidenceRegister, ComplianceSummary} from './GovernanceV11.jsx';
/**
 * منصة حوكمة وإدارة البيانات الداخلية | مكتب إدارة البيانات
 * ملف React واحد متكامل ومستقل (Self-contained) جاهز للوضع مباشرة في: src/DMOPlatform.jsx
 *
 * المتطلبات البرمجية (dependencies):
 * - react, react-dom
 * - lucide-react
 * - recharts
 * - tailwindcss
 * - خط Google Font: IBM Plex Sans Arabic (يُحمّل في index.html)
 *
 * ملاحظة:
 * - هذا الملف لا يحتوي على أي استيرادات نسبية (./ أو ../) ويعمل مباشرة كملف واحد.
 * - جميع التعديلات تُحفظ محلياً في المتصفح عبر localStorage.
 * - اسم الجهة اختياري وفارغ افتراضياً (يظهر فقط في ترويسة PDF عند إدخاله من الإعدادات).
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Edit3,
  FileJson,
  FileSpreadsheet,
  FolderArchive,
  Gavel,
  GitCompare,
  Info,
  Layers,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

// ============================================================
// مساعدات التواريخ والتصدير والتغطية (Helpers)
// ============================================================

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(targetISO) {
  if (!targetISO) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(targetISO + 'T00:00:00');
  const diff = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

function formatDateAr(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(iso + 'T00:00:00'));
  } catch {
    return iso;
  }
}

function downloadCSV(filename, rows, columns) {
  const header = columns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
  const body = rows
    .map((row) =>
      columns
        .map((c) => {
          const val = typeof c.value === 'function' ? c.value(row) : row[c.key];
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\n');
  const csvContent = '\uFEFF' + header + '\n' + body;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function triggerPrint() {
  window.print();
}

function genId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}-${Date.now().toString().slice(-4)}`;
}

function computeCoverage(doc, allDepartments) {
  const targeted =
    !doc.targetDepartments || doc.targetDepartments.includes('جميع الإدارات')
      ? allDepartments
      : doc.targetDepartments;
  const ackedSet = new Set((doc.acknowledgments || []).map((a) => a.department));
  const ackedCount = targeted.filter((d) => ackedSet.has(d)).length;
  const total = targeted.length || 1;
  const percent = Math.round((ackedCount / total) * 100);
  return { targeted, ackedCount, total: targeted.length, percent };
}

function isPolicyTargetedForDept(doc, dept) {
  if (!doc.targetDepartments || doc.targetDepartments.length === 0) return true;
  if (doc.targetDepartments.includes('جميع الإدارات')) return true;
  return doc.targetDepartments.includes(dept);
}

// ============================================================
// البيانات المرجعية والبيانات التجريبية الأولية (Data)
// ============================================================

const DEPARTMENTS = [
  'الموارد البشرية',
  'الشؤون المالية',
  'تقنية المعلومات',
  'التخطيط والابتكار',
  'العمليات والتشغيل',
  'الشؤون القانونية',
];

const TARGET_AUDIENCES = [
  'جميع الإدارات',
  'جميع المنسوبين',
  'مختصو البيانات',
  'تقنية المعلومات',
  'القيادات العليا',
];

const CLASSIFICATION_LEVELS = ['عام', 'مقيد', 'سري', 'سري للغاية'];

const NDMO_DOMAINS = [
  { code: 'DG', name: 'حوكمة البيانات' },
  { code: 'MCM', name: 'دليل البيانات والبيانات الوصفية' },
  { code: 'DQ', name: 'جودة البيانات' },
  { code: 'DO', name: 'تخزين وتشغيل البيانات' },
  { code: 'DCM', name: 'إدارة المحتوى والوثائق' },
  { code: 'DAM', name: 'النمذجة وهيكلة البيانات' },
  { code: 'DSI', name: 'تكامل البيانات ومشاركتها' },
  { code: 'RMD', name: 'البيانات المرجعية والرئيسية' },
  { code: 'BIA', name: 'ذكاء الأعمال والتحليلات' },
  { code: 'DVR', name: 'تحقيق القيمة من البيانات' },
  { code: 'OD', name: 'البيانات المفتوحة' },
  { code: 'FOI', name: 'حرية المعلومات' },
  { code: 'DC', name: 'تصنيف البيانات' },
  { code: 'PDP', name: 'حماية البيانات الشخصية' },
];

const RACI_MATRIX = [
  {
    activity: 'اعتماد السياسات وإطار الحوكمة',
    committee: 'A',
    dmo: 'R',
    owner: 'C',
    steward: 'I',
    it: 'I',
  },
  {
    activity: 'تصنيف أصول البيانات وتحديث الدليل',
    committee: 'I',
    dmo: 'C',
    owner: 'A',
    steward: 'R',
    it: 'C',
  },
  {
    activity: 'الموافقة على تبادل البيانات الداخلي',
    committee: 'I',
    dmo: 'C',
    owner: 'A',
    steward: 'R',
    it: 'I',
  },
  {
    activity: 'فحص ما قبل الإطلاق للمشاريع والاستبانات',
    committee: 'I',
    dmo: 'A',
    owner: 'C',
    steward: 'R',
    it: 'C',
  },
  {
    activity: 'اعتماد الاستثناءات المؤقتة',
    committee: 'A',
    dmo: 'R',
    owner: 'C',
    steward: 'I',
    it: 'C',
  },
  {
    activity: 'تنفيذ الضوابط التقنية وحفظ النسخ الاحتياطية',
    committee: 'I',
    dmo: 'I',
    owner: 'C',
    steward: 'I',
    it: 'R / A',
  },
];

const INITIAL_STATE = {
  governance: governanceDefaults,
  settings: {
    entityName: '',
  },

  policies: [
    {
      id: 'POL-DG-01',
      type: 'إطار حوكمة',
      title: 'إطار حوكمة البيانات المؤسسي',
      code: 'FRM-DG-001',
      version: '2.0',
      previousVersion: '1.2',
      status: 'معتمدة ومنشورة',
      classification: 'مقيد',
      owner: 'مكتب إدارة البيانات',
      targetAudience: 'جميع الإدارات',
      targetDepartments: ['جميع الإدارات'],
      lastUpdated: addDaysISO(-18),
      nextReviewDate: addDaysISO(24),
      changeLog: [
        'إضافة مسار واضح لنقل عهدة مختص البيانات عند الانتقال أو المغادرة.',
        'تحديث مصفوفة المسؤوليات (RACI) لتوضيح دور مالك البيانات في التبادل الداخلي.',
        'توحيد آلية توثيق الوصول للسياسات عبر زر «تأكيد الاطلاع والتعميم».',
      ],
      previousDiffSummary:
        'في الإصدار 1.2 كانت مصفوفة المسؤوليات عامة دون فصل واضح بين دور مالك البيانات ومختص البيانات، كما لم يتضمن الإطار إجراءً موثقاً لتسليم العهدة.',
      currentDiffSummary:
        'في الإصدار 2.0 أُضيفت طبقة تشغيلية تفصل المهام عبر مصفوفة RACI المحدثة، وتم تضمين إجراء تسليم العهدة ودورة المراجعة السنوية للوثائق.',
      actionLink: { label: 'عرض دليل الأصول والملاك', targetTab: 'assets' },
      sections: [
        {
          heading: '1. الهدف والنطاق',
          body: 'يحدد هذا الإطار المرجعية التنظيمية الداخلية لإدارة وحوكمة أصول البيانات داخل الإدارات كافة، لضمان وضوح الأدوار والمسؤوليات وحماية البيانات واستخدامها بفاعلية لدعم القرار المؤسسي.',
        },
        {
          heading: '2. الطبقات التنظيمية الثلاث',
          body: 'تقوم الحوكمة الداخلية على ثلاث طبقات متكاملة: الطبقة الاستراتيجية (لجنة حوكمة البيانات)، والطبقة التنظيمية والإشرافية (مكتب إدارة البيانات)، والطبقة التشغيلية (ملاك البيانات ومختصو البيانات في الإدارات بالتعاون مع تقنية المعلومات).',
        },
        {
          heading: '3. آلية التحديث والاطلاع',
          body: 'يُراجع هذا الإطار سنوياً أو عند صدور تحديثات تنظيمية جوهرية، ويُبلّغ المعنيون بملخص التعديلات مع توثيق «تأكيد الاطلاع» لكل إدارة مستهدفة.',
        },
      ],
      versions: [
        { version: '2.0', date: addDaysISO(-18), note: 'تحديث RACI وإضافة إجراء نقل العهدة' },
        { version: '1.2', date: addDaysISO(-185), note: 'إضافة مهام مختصي البيانات وتصنيف الأصول' },
        { version: '1.0', date: addDaysISO(-390), note: 'الإصدار التأسيسي الأول' },
      ],
      acknowledgments: [
        { department: 'الموارد البشرية', name: 'ممثل الموارد البشرية (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-16), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'تقنية المعلومات', name: 'ممثل تقنية المعلومات (تجريبي)', role: 'ممثل تقنية المعلومات', date: addDaysISO(-15), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'التخطيط والابتكار', name: 'ممثل التخطيط (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-12), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'الشؤون القانونية', name: 'ممثل الشؤون القانونية (تجريبي)', role: 'المستشار القانوني', date: addDaysISO(-10), method: 'تأكيد الاطلاع' },
      ],
      questions: [
        {
          id: 'Q-101',
          department: 'العمليات والتشغيل',
          askedBy: 'ممثل العمليات (تجريبي)',
          question: 'هل يلزم تعيين مختص بيانات بديل لكل إدارة في حال الإجازات الطويلة؟',
          answer: 'نعم، يُوصى بتحديد مختص بيانات بديل لكل إدارة في دليل الأصول لضمان استمرارية اعتماد طلبات تبادل البيانات وعدم تعطل الأعمال.',
          status: 'توضيح معتمد',
          date: addDaysISO(-9),
        },
      ],
    },
    {
      id: 'POL-DC-02',
      type: 'سياسة',
      title: 'سياسة تصنيف البيانات ومناولتها',
      code: 'POL-DC-002',
      version: '1.4',
      previousVersion: '1.3',
      status: 'معتمدة ومنشورة',
      classification: 'مقيد',
      owner: 'مكتب إدارة البيانات',
      targetAudience: 'جميع المنسوبين',
      targetDepartments: ['جميع الإدارات'],
      lastUpdated: addDaysISO(-7),
      nextReviewDate: addDaysISO(180),
      changeLog: [
        'إضافة ضوابط واضحة لتداول الملفات المصنفة «مقيد» و«سري» داخل البريد الداخلي.',
        'إلزام تحديث مستوى التصنيف قبل رفع أي طلب تبادل بيانات بين الإدارات.',
        'تبسيط معايير التمييز بين «عام» و«مقيد» بمثال تطبيقي.',
      ],
      previousDiffSummary:
        'في الإصدار 1.3 لم يُذكر بوضوح شرط التحقق المسبق من التصنيف عند تبادل الملفات الداخلية بين إدارتين.',
      currentDiffSummary:
        'في الإصدار 1.4 أصبح تحديد مستوى التصنيف إلزامياً في نموذج تبادل البيانات الداخلي قبل موافقة مالك البيانات.',
      actionLink: { label: 'فتح بوابة تبادل البيانات الداخلي', targetTab: 'sharing' },
      sections: [
        {
          heading: '1. مستويات التصنيف المعتمدة',
          body: 'تُصنف أصول البيانات إلى أربعة مستويات رئيسية: عام، مقيد، سري، وسري للغاية، ويُحدد المستوى استناداً إلى أثر الإفصاح غير المصرح به على الأعمال أو المستفيدين.',
        },
        {
          heading: '2. مسؤولية التصنيف',
          body: 'يتولى مالك البيانات بالتعاون مع مختص البيانات في الإدارة تحديد مستوى التصنيف عند إنشاء أي أصل بيانات جديد أو تحديثه.',
        },
        {
          heading: '3. ضوابط التداول والمشاركة',
          body: 'يُمنع تداول البيانات المصنفة «سري» أو «سري للغاية» عبر قنوات غير معتمدة، ويخضع أي تبادل داخلي لمسار الموافقة الموثّق في المنصة.',
        },
      ],
      versions: [
        { version: '1.4', date: addDaysISO(-7), note: 'تحديث ضوابط التداول والربط مع التبادل الداخلي' },
        { version: '1.3', date: addDaysISO(-160), note: 'تحديث أمثلة تصنيف الملفات التشغيلية' },
      ],
      acknowledgments: [
        { department: 'الموارد البشرية', name: 'ممثل الموارد البشرية (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-5), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'الشؤون المالية', name: 'ممثل الشؤون المالية (تجريبي)', role: 'مختص بيانات', date: addDaysISO(-4), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'تقنية المعلومات', name: 'ممثل تقنية المعلومات (تجريبي)', role: 'ممثل تقنية المعلومات', date: addDaysISO(-3), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'التخطيط والابتكار', name: 'ممثل التخطيط (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-2), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'الشؤون القانونية', name: 'ممثل الشؤون القانونية (تجريبي)', role: 'المستشار القانوني', date: addDaysISO(-1), method: 'تأكيد الاطلاع' },
      ],
      questions: [],
    },
    {
      id: 'POL-PDP-03',
      type: 'سياسة',
      title: 'سياسة حماية البيانات الشخصية والخصوصية',
      code: 'POL-PDP-003',
      version: '2.1',
      previousVersion: '2.0',
      status: 'معتمدة ومنشورة',
      classification: 'عام',
      owner: 'مسؤول حماية البيانات الشخصية',
      targetAudience: 'جميع الإدارات',
      targetDepartments: ['جميع الإدارات'],
      lastUpdated: addDaysISO(-32),
      nextReviewDate: addDaysISO(18),
      changeLog: [
        'إضافة إلزامية «فحص ما قبل الإطلاق» لأي استبانة أو نظام جديد يجمع بيانات شخصية.',
        'تحديد الحد الأدنى من البيانات المطلوب جمعها في النماذج الداخلية والخارجية.',
      ],
      previousDiffSummary:
        'في الإصدار 2.0 كان الفحص المسبق للمشاريع اختيارياً وتُراجع الاستبانات بعد إعدادها.',
      currentDiffSummary:
        'في الإصدار 2.1 أصبح الفحص عبر بوابة ما قبل الإطلاق خطوة تنظيمية قبل تدشين أي مشروع أو استبانة.',
      actionLink: { label: 'إجراء فحص ما قبل الإطلاق', targetTab: 'prelaunch' },
      sections: [
        {
          heading: '1. مبدأ الحد الأدنى من البيانات',
          body: 'تلتزم جميع الإدارات بجمع الحد الأدنى اللازم فقط من البيانات الشخصية لتحقيق الغرض المحدد والمشروع.',
        },
        {
          heading: '2. التقييم المبكر قبل الإطلاق',
          body: 'قبل إطلاق أي خدمة رقمية أو استبانة أو تعاقد مع مورد يعالج بيانات، يُعبّأ فحص ما قبل الإطلاق في المنصة لتقييم المخاطر مبكراً.',
        },
      ],
      versions: [
        { version: '2.1', date: addDaysISO(-32), note: 'ربط الاستبانات والمشاريع بفحص ما قبل الإطلاق' },
        { version: '2.0', date: addDaysISO(-210), note: 'مواءمة السياسة مع متطلبات الخصوصية' },
      ],
      acknowledgments: [
        { department: 'الموارد البشرية', name: 'ممثل الموارد البشرية (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-28), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'تقنية المعلومات', name: 'ممثل تقنية المعلومات (تجريبي)', role: 'ممثل تقنية المعلومات', date: addDaysISO(-25), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'الشؤون القانونية', name: 'ممثل الشؤون القانونية (تجريبي)', role: 'المستشار القانوني', date: addDaysISO(-22), method: 'تأكيد الاطلاع' },
      ],
      questions: [
        {
          id: 'Q-201',
          department: 'التخطيط والابتكار',
          askedBy: 'ممثل التخطيط (تجريبي)',
          question: 'هل الاستبانات الداخلية المجهولة الهوية تحتاج إلى فحص ما قبل الإطلاق؟',
          answer: 'نعم، الفحص يستغرق دقيقتين فقط ويؤكد فعلياً عدم وجود حقول غير مقصودة قد تكشف هوية المشارك.',
          status: 'توضيح معتمد',
          date: addDaysISO(-14),
        },
      ],
    },
    {
      id: 'PLN-STR-04',
      type: 'خطة',
      title: 'خطة تفعيل حوكمة البيانات التشغيلية للعام الحالي',
      code: 'PLN-DG-004',
      version: '1.1',
      previousVersion: '1.0',
      status: 'معتمدة ومنشورة',
      classification: 'مقيد',
      owner: 'مكتب إدارة البيانات',
      targetAudience: 'مختصو البيانات',
      targetDepartments: ['الموارد البشرية', 'الشؤون المالية', 'تقنية المعلومات', 'التخطيط والابتكار', 'العمليات والتشغيل'],
      lastUpdated: addDaysISO(-12),
      nextReviewDate: addDaysISO(90),
      changeLog: [
        'إعادة جدولة تسليم قاموس المؤشرات الموحد للربع الحالي.',
        'تخصيص مؤشر متابعة لمواعيد انتهاء الاستثناءات المؤقتة.',
      ],
      previousDiffSummary:
        'في الإصدار 1.0 لم يتضمن جدول المبادرات توثيق المؤشرات الموحدة لكل إدارة.',
      currentDiffSummary:
        'في الإصدار 1.1 تم تضمين هدف تسجيل أهم 3 مؤشرات رئيسية من كل إدارة في القاموس الموحد.',
      actionLink: { label: 'استعراض لوحة مهام الإدارات', targetTab: 'tasks' },
      sections: [
        {
          heading: '1. أهداف المرحلة الحالية',
          body: 'تحقيق تغطية كاملة لتأكيد الاطلاع على السياسات الأساسية، واستكمال تعيين الملاك والمختصين البدلاء للأصول الحرجة، وتنظيم مسارات التبادل الداخلي.',
        },
        {
          heading: '2. المخرجات المتوقعة من الإدارات',
          body: 'تحديث بطاقات الأصول المسندة، توثيق المؤشرات المستخدمة في التقارير التنفيذية، وإجراء فحص ما قبل الإطلاق لأي مبادرة جديدة.',
        },
      ],
      versions: [
        { version: '1.1', date: addDaysISO(-12), note: 'تحديث الجدول الزمني ومبادرة القاموس الموحد' },
        { version: '1.0', date: addDaysISO(-120), note: 'اعتماد الخطة السنوية' },
      ],
      acknowledgments: [
        { department: 'تقنية المعلومات', name: 'ممثل تقنية المعلومات (تجريبي)', role: 'ممثل تقنية المعلومات', date: addDaysISO(-8), method: 'تأكيد الاطلاع والتعميم' },
        { department: 'التخطيط والابتكار', name: 'ممثل التخطيط (تجريبي)', role: 'مختصة بيانات', date: addDaysISO(-6), method: 'تأكيد الاطلاع والتعميم' },
      ],
      questions: [],
    },
    {
      id: 'POL-DSI-05',
      type: 'سياسة',
      title: 'سياسة وضوابط تبادل البيانات الداخلي',
      code: 'POL-DSI-005',
      version: '1.0',
      previousVersion: null,
      status: 'مسودة قيد المراجعة',
      classification: 'مقيد',
      owner: 'مكتب إدارة البيانات',
      targetAudience: 'تقنية المعلومات',
      targetDepartments: ['تقنية المعلومات', 'الشؤون القانونية', 'العمليات والتشغيل'],
      lastUpdated: addDaysISO(-2),
      nextReviewDate: addDaysISO(365),
      changeLog: [
        'إصدار أولي لتنظيم طلبات نقل البيانات بين الأنظمة والإدارات.',
      ],
      previousDiffSummary: '',
      currentDiffSummary: 'إصدار مسودة جديدة للمراجعة قبل الاعتماد والنشر.',
      actionLink: { label: 'فتح بوابة تبادل البيانات الداخلي', targetTab: 'sharing' },
      sections: [
        {
          heading: '1. مسار الموافقة الداخلي',
          body: 'يمر كل طلب تبادل داخلي بأربع مراحل: تقديم الطلب مع توضيح الغرض، موافقة مالك البيانات، تحقق مكتب إدارة البيانات من التصنيف والخصوصية، ثم توثيق التسليم وتاريخ انتهاء الاستخدام.',
        },
      ],
      versions: [
        { version: '1.0', date: addDaysISO(-2), note: 'إعداد المسودة الأولى' },
      ],
      acknowledgments: [],
      questions: [],
    },
  ],

  tasks: [
    {
      id: 'TSK-101',
      title: 'تحديد مختص بيانات بديل وتحديث بيانات التواصل',
      department: 'العمليات والتشغيل',
      assignee: 'ممثل العمليات (تجريبي)',
      dueDate: addDaysISO(-3),
      status: 'متأخر',
      priority: 'عالية',
      linkedPolicy: 'FRM-DG-001',
      notes: 'مطلوب لتفادي تعطل طلبات التبادل الداخلي خلال الإجازات.',
      evidenceNote: '',
    },
    {
      id: 'TSK-102',
      title: 'مراجعة تصنيف ملف العقود والمشتريات للعام الحالي',
      department: 'الشؤون المالية',
      assignee: 'ممثل الشؤون المالية (تجريبي)',
      dueDate: addDaysISO(6),
      status: 'قيد التنفيذ',
      priority: 'عالية',
      linkedPolicy: 'POL-DC-002',
      notes: 'التأكد من وضع تصنيف «مقيد» أو «سري» على المرفقات المالية.',
      evidenceNote: 'تم جرد 70% من العقود وجارٍ استكمال الباقي.',
    },
    {
      id: 'TSK-103',
      title: 'تحديث قائمة المؤشرات المعتمدة في تقرير الأداء الربعي',
      department: 'التخطيط والابتكار',
      assignee: 'ممثل التخطيط (تجريبي)',
      dueDate: addDaysISO(4),
      status: 'بانتظار اعتماد المكتب',
      priority: 'متوسطة',
      linkedPolicy: 'PLN-DG-004',
      notes: 'إدخال معادلات الاحتساب المعتمدة داخل قاموس المصطلحات.',
      evidenceNote: 'تمت إضافة 4 مؤشرات رئيسية للقاموس للمراجعة.',
    },
    {
      id: 'TSK-104',
      title: 'تأكيد تعميم تحديث سياسة تصنيف البيانات على فرق العمل',
      department: 'الموارد البشرية',
      assignee: 'ممثل الموارد البشرية (تجريبي)',
      dueDate: addDaysISO(10),
      status: 'مكتمل',
      priority: 'عادية',
      linkedPolicy: 'POL-DC-002',
      notes: 'تم إرسال ملخص «ما الجديد» للفريق وتوثيق الوصول.',
      evidenceNote: 'تم الضغط على تأكيد الاطلاع والتعميم بتاريخ الأسبوع الماضي.',
    },
    {
      id: 'TSK-105',
      title: 'توثيق نسخة احتياطية لجدول صلاحيات الأنظمة الداخلية',
      department: 'تقنية المعلومات',
      assignee: 'ممثل تقنية المعلومات (تجريبي)',
      dueDate: addDaysISO(14),
      status: 'جديد',
      priority: 'متوسطة',
      linkedPolicy: 'FRM-DG-001',
      notes: 'مطابقة الصلاحيات مع قائمة ملاك البيانات المحدثة.',
      evidenceNote: '',
    },
  ],

  assets: [
    {
      id: 'AST-001',
      name: 'قاعدة بيانات الموظفين والهيكل الإداري',
      department: 'الموارد البشرية',
      classification: 'سري',
      criticality: 'حرج',
      owner: 'مدير عام الموارد البشرية',
      steward: 'ممثل الموارد البشرية (تجريبي)',
      backupSteward: 'مختص بديل 01 (تجريبي)',
      systemName: 'نظام الموارد البشرية (ERP)',
      ndcStatus: 'مُسجّل',
      lastReviewed: addDaysISO(-20),
      handoverHistory: [],
    },
    {
      id: 'AST-002',
      name: 'سجل العقود والالتزامات المالية',
      department: 'الشؤون المالية',
      classification: 'مقيد',
      criticality: 'حرج',
      owner: 'مدير عام الشؤون المالية',
      steward: 'ممثل الشؤون المالية (تجريبي)',
      backupSteward: 'غير محدد',
      systemName: 'منصة المنافسات والمالية',
      ndcStatus: 'قيد المراجعة',
      lastReviewed: addDaysISO(-45),
      handoverHistory: [],
    },
    {
      id: 'AST-003',
      name: 'دليل الخدمات والإحصاءات السنوية المجمّعة',
      department: 'التخطيط والابتكار',
      classification: 'عام',
      criticality: 'متوسط',
      owner: 'مدير إدارة التخطيط',
      steward: 'ممثل التخطيط (تجريبي)',
      backupSteward: 'مختص بديل 02 (تجريبي)',
      systemName: 'مستودع التقارير التنفيذية',
      ndcStatus: 'مُسجّل',
      lastReviewed: addDaysISO(-10),
      handoverHistory: [],
    },
    {
      id: 'AST-004',
      name: 'سجل عمليات التشغيل وطلبات الدعم الميداني',
      department: 'العمليات والتشغيل',
      classification: 'مقيد',
      criticality: 'حرج',
      owner: 'مدير العمليات',
      steward: 'ممثل العمليات (تجريبي)',
      backupSteward: 'غير محدد',
      systemName: 'بوابة العمليات الداخلية',
      ndcStatus: 'غير مسجّل',
      lastReviewed: addDaysISO(-70),
      handoverHistory: [],
    },
    {
      id: 'AST-005',
      name: 'سجل التراخيص والصلاحيات التقنية',
      department: 'تقنية المعلومات',
      classification: 'سري للغاية',
      criticality: 'حرج',
      owner: 'مدير تقنية المعلومات',
      steward: 'ممثل تقنية المعلومات (تجريبي)',
      backupSteward: 'مختص بديل 03 (تجريبي)',
      systemName: 'نظام إدارة الهويات (IAM)',
      ndcStatus: 'مُسجّل',
      lastReviewed: addDaysISO(-12),
      handoverHistory: [],
    },
  ],

  glossary: [
    {
      id: 'GLS-01',
      term: 'المستفيد النشط',
      category: 'مؤشر تنفيذي',
      definition: 'أي مستفيد نفّذ معاملة واحدة مكتملة على الأقل خلال آخر 12 شهراً دون احتساب الطلبات الملغاة.',
      formula: 'عدد المستفيدين الفريدين بمعاملة مكتملة ÷ إجمالي المسجلين خلال الفترة × 100',
      sourceSystem: 'بوابة العمليات الداخلية',
      ownerDept: 'العمليات والتشغيل',
      status: 'معتمد',
      lastUpdated: addDaysISO(-15),
    },
    {
      id: 'GLS-02',
      term: 'نسبة الوصول والاطلاع على السياسات',
      category: 'مؤشر حوكمة',
      definition: 'نسبة الإدارات المستهدفة التي ضغط ممثلوها على زر «تأكيد الاطلاع» أو «تأكيد الاطلاع والتعميم» لآخر إصدار منشور.',
      formula: 'عدد الإدارات المؤكدة للاطلاع ÷ إجمالي الإدارات المستهدفة × 100',
      sourceSystem: 'منصة حوكمة وإدارة البيانات الداخلية',
      ownerDept: 'مكتب إدارة البيانات',
      status: 'معتمد',
      lastUpdated: addDaysISO(-5),
    },
    {
      id: 'GLS-03',
      term: 'العقد الساري',
      category: 'مصطلح مالي',
      definition: 'أي عقد موقّع لم ينقضِ تاريخ انتهائه ولم يصدر بحقه قرار إنهاء أو تعليق رسمي.',
      formula: 'حصر العقود بحالة «نشط» وتاريخ نهاية أكبر من تاريخ اليوم',
      sourceSystem: 'منصة المنافسات والمالية',
      ownerDept: 'الشؤون المالية',
      status: 'معتمد',
      lastUpdated: addDaysISO(-30),
    },
    {
      id: 'GLS-04',
      term: 'معدل دوران الموظفين السنوي',
      category: 'مؤشر موارد بشرية',
      definition: 'نسبة الموظفين الذين غادروا خلال العام الميلادي إلى متوسط إجمالي عدد الموظفين خلال نفس العام.',
      formula: '(عدد المغادرين ÷ متوسط عدد الموظفين) × 100',
      sourceSystem: 'نظام الموارد البشرية (ERP)',
      ownerDept: 'الموارد البشرية',
      status: 'قيد المراجعة',
      lastUpdated: addDaysISO(-8),
    },
  ],

  sharingRequests: [
    {
      id: 'SHR-2026-01',
      title: 'مشاركة بيانات إحصاءات التوظيف لإعداد التقرير السنوي',
      requestingDept: 'التخطيط والابتكار',
      ownerDept: 'الموارد البشرية',
      assetName: 'قاعدة بيانات الموظفين والهيكل الإداري',
      classification: 'مقيد',
      purpose: 'استخراج أرقام إجمالية مجمّعة (دون أسماء أو هويات) لإعداد ملخص التقرير السنوي.',
      expiryDate: addDaysISO(60),
      stage: 3, // 1: طلب جديد, 2: موافقة المالك, 3: تحقق المكتب, 4: تم التسليم وموثق
      createdDate: addDaysISO(-6),
      notes: 'تمت موافقة مالك البيانات على النسخة المجمّعة؛ بانتظار التحقق النهائي من المكتب.',
    },
    {
      id: 'SHR-2026-02',
      title: 'الربط الداخلي مع جدول أرقام العقود المعتمدة',
      requestingDept: 'العمليات والتشغيل',
      ownerDept: 'الشؤون المالية',
      assetName: 'سجل العقود والالتزامات المالية',
      classification: 'مقيد',
      purpose: 'التحقق من سريان عقود الصيانة قبل إغلاق أوامر العمل الميدانية.',
      expiryDate: addDaysISO(180),
      stage: 4,
      createdDate: addDaysISO(-19),
      notes: 'تم توثيق التسليم عبر واجهة قراءة فقط (Read-only).',
    },
    {
      id: 'SHR-2026-03',
      title: 'بيانات مستخدمي البوابة لتحليل أوقات الذروة',
      requestingDept: 'تقنية المعلومات',
      ownerDept: 'العمليات والتشغيل',
      assetName: 'سجل عمليات التشغيل وطلبات الدعم الميداني',
      classification: 'سري',
      purpose: 'تحسين سعة الخوادم خلال فترات الضغط العالي.',
      expiryDate: addDaysISO(30),
      stage: 2,
      createdDate: addDaysISO(-2),
      notes: 'بانتظار موافقة مالك البيانات في إدارة العمليات والتشغيل.',
    },
  ],

  preLaunchChecks: [
    {
      id: 'PLC-2026-01',
      projectName: 'استبانة رضا المنسوبين عن بيئة العمل',
      department: 'الموارد البشرية',
      projectType: 'استبانة',
      submittedBy: 'ممثل الموارد البشرية (تجريبي)',
      date: addDaysISO(-5),
      hasPersonalData: false,
      involvesVendor: false,
      hasSensitiveData: false,
      storageLocation: 'سحابة داخلية معتمدة',
      retentionDefined: true,
      riskLevel: 'منخفض',
      status: 'معتمد للإطلاق',
      dmoComment: 'الاستبانة مجهولة الهوية ومخزنة داخلياً؛ لا توجد مخاطر جوهرية.',
    },
    {
      id: 'PLC-2026-02',
      projectName: 'تطبيق جدولة الزيارات الميدانية مع مورد خارجي',
      department: 'العمليات والتشغيل',
      projectType: 'نظام / تطبيق',
      submittedBy: 'ممثل العمليات (تجريبي)',
      date: addDaysISO(-2),
      hasPersonalData: true,
      involvesVendor: true,
      hasSensitiveData: true,
      storageLocation: 'خوادم مورد خارجي',
      retentionDefined: false,
      riskLevel: 'مرتفع',
      status: 'يتطلب مراجعة تفصيلية',
      dmoComment: 'يلزم استضافة البيانات داخل المملكة وتوقيع ملحق حماية البيانات مع المورد وتحديد مدة الاستبقاء قبل الإطلاق.',
    },
  ],

  exceptions: [
    {
      id: 'EXC-2026-01',
      title: 'تأجيل تفعيل التصنيف الآلي لمرفقات الأرشيف القديم',
      department: 'الشؤون المالية',
      assetName: 'أرشيف الفواتير (2019-2022)',
      policyRef: 'POL-DC-002',
      reason: 'النظام القديم لا يدعم إضافة وسوم التصنيف برمجياً، ومن المقرر استبداله نهاية الربع القادم.',
      compensatingControl: 'حصر صلاحيات الاطلاع في 3 موظفين مخوّلين فقط ومراجعة سجل الدخول شهرياً.',
      expiryDate: addDaysISO(18),
      status: 'نشط - قريب من الانتهاء',
      approvedBy: 'لجنة حوكمة البيانات',
    },
    {
      id: 'EXC-2026-02',
      title: 'الاحتفاظ بنسخة تشغيلية مؤقتة أثناء ترحيل قاعدة البيانات',
      department: 'تقنية المعلومات',
      assetName: 'نسخة اختبار ترحيل نظام الهويات',
      policyRef: 'FRM-DG-001',
      reason: 'الحاجة للتحقق من سلامة نقل الحسابات والصلاحيات خلال مرحلة الانتقال للنسخة الجديدة.',
      compensatingControl: 'تشفير النسخة بالكامل وعزلها عن الشبكة العامة وإتلافها فور اكتمال الترحيل.',
      expiryDate: addDaysISO(55),
      status: 'نشط',
      approvedBy: 'مدير مكتب إدارة البيانات',
    },
  ],

  decisions: [
    {
      id: 'DEC-2026-01',
      title: 'اعتماد عبارة «تأكيد الاطلاع» ومؤشر «نسبة الوصول والاطلاع» في جميع تعميمات السياسات',
      meetingNo: 'الاجتماع الرابع - 2026',
      date: addDaysISO(-21),
      owner: 'مكتب إدارة البيانات',
      targetDate: addDaysISO(-7),
      status: 'مكتمل',
      summary: 'توحيد المصطلحات الإدارية لتكون واضحة وسلسة ومناسبة للإدارات التنفيذية.',
    },
    {
      id: 'DEC-2026-02',
      title: 'إلزام جميع الإدارات بتعيين مختص بيانات بديل للأصول الحرجة',
      meetingNo: 'الاجتماع الرابع - 2026',
      date: addDaysISO(-21),
      owner: 'مديرو الإدارات التنفيذية',
      targetDate: addDaysISO(14),
      status: 'قيد التنفيذ',
      summary: 'تحديث دليل الأصول باسم المختص البديل لتغطية الإجازات وانتقالات الموظفين.',
    },
    {
      id: 'DEC-2026-03',
      title: 'إدراج «فحص ما قبل الإطلاق» كشرط إلزامي في قائمة إطلاق المشاريع الرقمية',
      meetingNo: 'الاجتماع الخامس - 2026',
      date: addDaysISO(-8),
      owner: 'التخطيط والابتكار + مكتب إدارة البيانات',
      targetDate: addDaysISO(28),
      status: 'قيد التنفيذ',
      summary: 'التنسيق مع مكتب إدارة المشاريع لمنع تدشين أي مشروع أو استبانة قبل استكمال الفحص.',
    },
    {
      id: 'DEC-2026-04',
      title: 'مراجعة استثناء أرشيف الفواتير القديم وتحديد خطة الإغلاق النهائي',
      meetingNo: 'الاجتماع الخامس - 2026',
      date: addDaysISO(-8),
      owner: 'الشؤون المالية',
      targetDate: addDaysISO(-1),
      status: 'متأخر',
      summary: 'تقديم عرض مختصر للجنة يحدد موعد استبدال النظام أو تجديد الاستثناء لضمان عدم تقادمه.',
    },
  ],
};

// ============================================================
// مكوّنات الواجهة الأساسية (UI Components)
// ============================================================

function ClassificationBadge({ level }) {
  const styles = {
    'عام': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'مقيد': 'bg-amber-50 text-amber-800 border-amber-200',
    'سري': 'bg-rose-50 text-rose-800 border-rose-200',
    'سري للغاية': 'bg-[#2B1212] text-white border-[#2B1212]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        styles[level] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {level}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    'معتمدة ومنشورة': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'معتمد': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'معتمد للإطلاق': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'مكتمل': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'مُسجّل': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'توضيح معتمد': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'منخفض': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'نشط': 'bg-teal-50 text-teal-800 border-teal-200',
    'قيد التنفيذ': 'bg-sky-50 text-sky-800 border-sky-200',
    'قيد المراجعة': 'bg-amber-50 text-amber-800 border-amber-200',
    'مسودة قيد المراجعة': 'bg-amber-50 text-amber-800 border-amber-200',
    'بانتظار اعتماد المكتب': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'متوسط': 'bg-amber-50 text-amber-800 border-amber-200',
    'نشط - قريب من الانتهاء': 'bg-orange-50 text-orange-800 border-orange-200',
    'يتطلب مراجعة تفصيلية': 'bg-rose-50 text-rose-800 border-rose-200',
    'متأخر': 'bg-rose-50 text-rose-800 border-rose-200',
    'مرتفع': 'bg-rose-50 text-rose-800 border-rose-200',
    'غير مسجّل': 'bg-slate-100 text-slate-700 border-slate-200',
    'جديد': 'bg-slate-100 text-slate-700 border-slate-200',
    'منتهي': 'bg-slate-200 text-slate-700 border-slate-300',
    'مُغلق': 'bg-slate-200 text-slate-700 border-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        map[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status}
    </span>
  );
}

function KpiCard({ title, value, subtitle, icon: Icon, accent = 'primary', onClick }) {
  const accentMap = {
    primary: 'border-r-[#0F3D3E] text-[#0F3D3E] bg-[#0F3D3E]/5',
    teal: 'border-r-[#1B6B68] text-[#1B6B68] bg-[#1B6B68]/10',
    amber: 'border-r-amber-500 text-amber-700 bg-amber-50',
    emerald: 'border-r-emerald-600 text-emerald-700 bg-emerald-50',
    rose: 'border-r-rose-500 text-rose-700 bg-rose-50',
  };
  const borderClass = accentMap[accent]?.split(' ')[0] || 'border-r-[#0F3D3E]';
  const iconClass = accentMap[accent]?.split(' ').slice(1).join(' ') || 'text-[#0F3D3E] bg-[#0F3D3E]/5';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-right bg-white border border-slate-200/80 border-r-4 ${borderClass} rounded-2xl p-5 shadow-sm transition-all ${
        onClick ? 'hover:shadow-md hover:-translate-y-0.5 cursor-pointer' : 'cursor-default'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500 mb-1.5">{title}</p>
          <p className="text-3xl font-bold text-[#0F3D3E] leading-none mb-2">{value}</p>
          {subtitle && <p className="text-xs text-slate-600 leading-5">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </button>
  );
}

function Modal({ open, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] no-print">
      <div
        className={`w-full ${maxWidth} bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-[#F6F8F7]">
          <h3 className="text-base font-bold text-[#0F3D3E]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

function SectionHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F3D3E]">{title}</h2>
        {subtitle && <p className="text-sm text-slate-600 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F6F8F7] text-[#1B6B68] flex items-center justify-center mx-auto mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <p className="font-semibold text-slate-800 mb-1">{title}</p>
      {description && <p className="text-sm text-slate-500">{description}</p>}
    </div>
  );
}

function Toast({ message, type = 'success', onClose }) {
  if (!message) return null;
  const styles = {
    success: 'bg-[#0F3D3E] text-white border-[#1B6B68]',
    warning: 'bg-amber-600 text-white border-amber-500',
    info: 'bg-sky-700 text-white border-sky-600',
  };
  const Icon = type === 'warning' ? AlertTriangle : type === 'info' ? Info : CheckCircle2;
  return (
    <div className="fixed bottom-5 left-5 z-[60] no-print">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
          styles[type] || styles.success
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{message}</span>
        <button
          type="button"
          onClick={onClose}
          className="text-white/80 hover:text-white ms-2"
          aria-label="إغلاق التنبيه"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function PrintHeader({ entityName, title, meta }) {
  return (
    <div className="print-only border-b-2 border-[#0F3D3E] pb-4 mb-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          {entityName && entityName.trim() !== '' && (
            <p className="text-sm font-bold text-[#1B6B68] mb-1">{entityName.trim()}</p>
          )}
          <h1 className="text-2xl font-bold text-[#0F3D3E]">{title}</h1>
          <p className="text-xs text-slate-600 mt-1">
            منصة حوكمة وإدارة البيانات الداخلية | مكتب إدارة البيانات
          </p>
        </div>
        {meta && (
          <div className="text-xs text-slate-700 text-left space-y-1">
            {meta.map((item, idx) => (
              <div key={idx}>
                <span className="font-semibold">{item.label}: </span>
                <span>{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// لوحة القيادة المختصرة (DashboardView)
// ============================================================

function DashboardView({
  state,
  departments,
  role,
  activeDept,
  onNavigate,
}) {
  const publishedPolicies = state.policies.filter((p) => p.status === 'معتمدة ومنشورة');

  // Overall acknowledgment coverage rate (نسبة الوصول والاطلاع)
  let totalTargetPairs = 0;
  let totalAckPairs = 0;
  publishedPolicies.forEach((doc) => {
    const cov = computeCoverage(doc, departments);
    totalTargetPairs += cov.total;
    totalAckPairs += cov.ackedCount;
  });
  const overallCoverage =
    totalTargetPairs > 0 ? Math.round((totalAckPairs / totalTargetPairs) * 100) : 0;

  // Per-department coverage for Recharts bar chart
  const deptChartData = departments.map((dept) => {
    const relevantDocs = publishedPolicies.filter(
      (doc) =>
        !doc.targetDepartments ||
        doc.targetDepartments.includes('جميع الإدارات') ||
        doc.targetDepartments.includes(dept)
    );
    const acked = relevantDocs.filter((doc) =>
      (doc.acknowledgments || []).some((a) => a.department === dept)
    ).length;
    const rate = relevantDocs.length > 0 ? Math.round((acked / relevantDocs.length) * 100) : 0;
    return {
      department: dept,
      rate,
      acked,
      total: relevantDocs.length,
    };
  });

  // Critical assets with approved owner & steward
  const criticalAssets = state.assets.filter((a) => a.criticality === 'حرج');
  const assignedCritical = criticalAssets.filter(
    (a) => a.owner && a.owner !== 'غير محدد' && a.steward && a.steward !== 'غير محدد'
  );
  const ownershipRate =
    criticalAssets.length > 0
      ? Math.round((assignedCritical.length / criticalAssets.length) * 100)
      : 0;

  // Decisions summary
  const openDecisions = state.decisions.filter((d) => d.status !== 'مكتمل').length;
  const overdueDecisions = state.decisions.filter((d) => d.status === 'متأخر').length;

  // Expiring exceptions or policies needing review within 30 days
  const expiringExceptions = state.exceptions.filter((e) => {
    const d = daysBetween(e.expiryDate);
    return e.status !== 'مُغلق' && d !== null && d <= 30;
  });
  const reviewDuePolicies = state.policies.filter((p) => {
    const d = daysBetween(p.nextReviewDate);
    return d !== null && d <= 30;
  });
  const expiringTotal = expiringExceptions.length + reviewDuePolicies.length;

  // Urgent notifications list
  const alerts = [];
  expiringExceptions.forEach((exc) => {
    const d = daysBetween(exc.expiryDate);
    alerts.push({
      id: exc.id,
      type: 'exception',
      title: `استثناء قريب من الانتهاء: ${exc.title}`,
      meta: `${exc.department} • ${d <= 0 ? 'منتهي الصلاحية' : `متبقٍ ${d} يوماً`}`,
      tab: 'exceptions',
      badge: 'متأخر',
    });
  });
  reviewDuePolicies.forEach((pol) => {
    const d = daysBetween(pol.nextReviewDate);
    alerts.push({
      id: pol.id,
      type: 'policy',
      title: `موعد المراجعة الدورية: ${pol.title}`,
      meta: `الإصدار ${pol.version} • ${d <= 0 ? 'مستحقة الآن' : `متبقٍ ${d} يوماً`}`,
      tab: 'policies',
      badge: 'قريب من الانتهاء',
    });
  });
  state.tasks
    .filter((t) => t.status === 'متأخر')
    .forEach((t) => {
      alerts.push({
        id: t.id,
        type: 'task',
        title: `مهمة متأخرة: ${t.title}`,
        meta: `${t.department} • استحقاق ${formatDateAr(t.dueDate)}`,
        tab: 'tasks',
        badge: 'متأخر',
      });
    });
  state.preLaunchChecks
    .filter((c) => c.status === 'يتطلب مراجعة تفصيلية')
    .forEach((c) => {
      alerts.push({
        id: c.id,
        type: 'prelaunch',
        title: `فحص ما قبل الإطلاق: ${c.projectName}`,
        meta: `${c.department} • مستوى المخاطر: ${c.riskLevel}`,
        tab: 'prelaunch',
        badge: 'يتطلب مراجعة تفصيلية',
      });
    });

  // Unacknowledged policies for current dept if in Executive Dept view
  const pendingForDept =
    role === 'departments'
      ? publishedPolicies.filter(
          (doc) =>
            (!doc.targetDepartments ||
              doc.targetDepartments.includes('جميع الإدارات') ||
              doc.targetDepartments.includes(activeDept)) &&
            !(doc.acknowledgments || []).some((a) => a.department === activeDept)
        )
      : [];

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner — NO fake entity name */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0F3D3E] via-[#145050] to-[#1B6B68] text-white p-6 md:p-8 shadow-sm">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-teal-50 text-xs font-medium mb-3">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>مكتب إدارة البيانات • لوحة القيادة المختصرة</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold leading-relaxed">
              ملخص تنفيذي يومي لحوكمة وإدارة البيانات الداخلية — متابعة الوصول للسياسات، الملكية، القرارات، والاستثناءات.
            </h1>
            {role === 'departments' && (
              <p className="mt-2 text-xs text-teal-100">
                تعرض البيانات الحالية بحسب منظور: <strong className="text-white">{activeDept}</strong>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={() => onNavigate('policies')}
              className="px-4 py-2.5 rounded-xl bg-white text-[#0F3D3E] text-sm font-bold hover:bg-teal-50 transition-colors flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>السياسات والخطط</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="px-4 py-2.5 rounded-xl bg-white/15 text-white border border-white/25 text-sm font-semibold hover:bg-white/25 transition-colors flex items-center gap-2"
            >
              <FolderArchive className="w-4 h-4" />
              <span>حزمة الأدلة</span>
            </button>
          </div>
        </div>
        <div className="pointer-events-none absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute left-28 -top-12 w-36 h-36 rounded-full bg-teal-300/10" />
      </div>

      {/* Department pending notice */}
      {pendingForDept.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                توجد {pendingForDept.length} وثائق محدثة بانتظار «تأكيد الاطلاع» من {activeDept}
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {pendingForDept.map((d) => d.title).join(' • ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('policies')}
            className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors shrink-0"
          >
            استعراض وتأكيد الاطلاع
          </button>
        </div>
      )}

      {/* 4 Core Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="نسبة الوصول والاطلاع على السياسات"
          value={`${overallCoverage}%`}
          subtitle={`${totalAckPairs} من أصل ${totalTargetPairs} تأكيد اطلاع للإدارات المستهدفة`}
          icon={BookOpen}
          accent="primary"
          onClick={() => onNavigate('policies')}
        />
        <KpiCard
          title="ملكية الأصول الحرجة"
          value={`${ownershipRate}%`}
          subtitle={`${assignedCritical.length} من ${criticalAssets.length} أصول حرجة لها مالك ومختص معتمد`}
          icon={Database}
          accent="emerald"
          onClick={() => onNavigate('assets')}
        />
        <KpiCard
          title="قرارات اللجنة قيد المتابعة"
          value={openDecisions}
          subtitle={
            overdueDecisions > 0
              ? `منها ${overdueDecisions} قرار متأخر عن الموعد المستهدف`
              : 'جميع القرارات ضمن الجدول الزمني'
          }
          icon={Gavel}
          accent={overdueDecisions > 0 ? 'amber' : 'teal'}
          onClick={() => onNavigate('decisions')}
        />
        <KpiCard
          title="تنبيهات الانتهاء والمراجعة"
          value={expiringTotal}
          subtitle={`${expiringExceptions.length} استثناءات • ${reviewDuePolicies.length} وثائق تستحق المراجعة`}
          icon={AlertTriangle}
          accent={expiringTotal > 0 ? 'rose' : 'teal'}
          onClick={() => onNavigate('exceptions')}
        />
      </div>

      {/* Chart + Urgent Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0F3D3E]">
                نسبة الوصول والاطلاع حسب الإدارة
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                مقارنة تغطية «تأكيد الاطلاع» لآخر الإصدارات المعتمدة والمنشورة
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F6F8F7] text-[#1B6B68] border border-slate-200">
              {publishedPolicies.length} وثائق منشورة
            </span>
          </div>

          <div dir="ltr" className="w-full h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptChartData}
                layout="vertical"
                margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={125}
                  tick={{ fill: '#0F3D3E', fontSize: 12, fontWeight: 500 }}
                />
                <Tooltip
                  formatter={(value, _name, props) => [
                    `${value}% (${props.payload.acked} من ${props.payload.total})`,
                    'نسبة الوصول والاطلاع',
                  ]}
                  contentStyle={{
                    fontFamily: '"IBM Plex Sans Arabic", sans-serif',
                    direction: 'rtl',
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="rate" radius={[0, 8, 8, 0]} barSize={24}>
                  {deptChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.rate >= 80
                          ? '#0F3D3E'
                          : entry.rate >= 50
                          ? '#1B6B68'
                          : '#D97706'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F3D3E]">إشعارات تحتاج إجراء</h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {alerts.length}
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-slate-700">لا توجد تنبيهات عاجلة حالياً</p>
              <p className="text-xs mt-1">جميع الوثائق والاستثناءات ضمن المسار المستقر.</p>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[290px] pe-1">
              {alerts.slice(0, 6).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onNavigate(alert.tab)}
                  className="w-full text-right p-3 rounded-xl border border-slate-200/80 hover:border-[#1B6B68]/40 hover:bg-[#F6F8F7] transition-all flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 leading-5 truncate">
                      {alert.title}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{alert.meta}</p>
                  </div>
                  <StatusBadge status={alert.badge === 'قريب من الانتهاء' ? 'نشط - قريب من الانتهاء' : alert.badge} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm no-print">
        <h3 className="text-sm font-bold text-[#0F3D3E] mb-3">اختصارات سريعة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'مراجعة السياسات وتأكيد الاطلاع',
              tab: 'policies',
              icon: BookOpen,
              desc: `${state.policies.length} وثائق وخطط`,
            },
            {
              label: 'متابعة مهام الإدارات',
              tab: 'tasks',
              icon: ClipboardCheck,
              desc: `${state.tasks.filter((t) => t.status !== 'مكتمل').length} مهام نشطة`,
            },
            {
              label: 'بوابة تبادل البيانات الداخلي',
              tab: 'sharing',
              icon: ArrowLeftRight,
              desc: `${state.sharingRequests.length} طلبات موثقة`,
            },
            {
              label: 'فحص ما قبل الإطلاق',
              tab: 'prelaunch',
              icon: ShieldCheck,
              desc: `${state.preLaunchChecks.length} فحوصات مسجلة`,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="flex items-center justify-between p-3.5 rounded-xl bg-[#F6F8F7] border border-slate-200/80 hover:border-[#1B6B68] hover:bg-white transition-all text-right group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#0F3D3E] text-white flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F3D3E] truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-[#1B6B68] transition-colors shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// مركز السياسات والخطط وإطار الحوكمة (PoliciesView)
// ============================================================

function PoliciesView({
  policies,
  departments,
  entityName,
  role,
  activeDept,
  onSavePolicy,
  onAcknowledge,
  onAskQuestion,
  onAnswerQuestion,
  onNavigate,
  showToast,
}) {
  const visiblePolicies = useMemo(() => {
    if (role === 'dmo') return policies;
    return policies.filter((p) => p.status === 'معتمدة ومنشورة');
  }, [policies, role]);

  const [selectedId, setSelectedId] = useState(visiblePolicies[0]?.id || policies[0]?.id);
  const [filterType, setFilterType] = useState('الكل');
  const [detailTab, setDetailTab] = useState('content'); // content | compare | acks | qa | framework
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [questionText, setQuestionText] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState({});

  const selectedDoc =
    visiblePolicies.find((p) => p.id === selectedId) || visiblePolicies[0] || null;

  const filteredList = visiblePolicies.filter((p) =>
    filterType === 'الكل' ? true : p.type === filterType
  );

  const openNewEditor = () => {
    setEditingDoc({
      id: genId('POL'),
      type: 'سياسة',
      title: '',
      code: `POL-${new Date().getFullYear()}-${String(policies.length + 1).padStart(2, '0')}`,
      version: '1.0',
      previousVersion: null,
      status: 'مسودة قيد المراجعة',
      classification: 'مقيد',
      owner: 'مكتب إدارة البيانات',
      targetAudience: 'جميع الإدارات',
      targetDepartments: ['جميع الإدارات'],
      lastUpdated: todayISO(),
      nextReviewDate: todayISO(),
      changeLogText: 'الإصدار التأسيسي الأول',
      previousDiffSummary: '',
      currentDiffSummary: '',
      actionLinkLabel: '',
      actionLinkTab: 'tasks',
      sections: [{ heading: '1. الهدف والنطاق', body: '' }],
      versions: [],
      acknowledgments: [],
      questions: [],
      isNew: true,
    });
    setEditorOpen(true);
  };

  const openEditEditor = (doc) => {
    setEditingDoc({
      ...doc,
      changeLogText: (doc.changeLog || []).join('\n'),
      actionLinkLabel: doc.actionLink?.label || '',
      actionLinkTab: doc.actionLink?.targetTab || 'tasks',
      sections: (doc.sections || []).map((s) => ({ ...s })),
      isNew: false,
    });
    setEditorOpen(true);
  };

  const handleSaveEditor = (e) => {
    e.preventDefault();
    if (!editingDoc.title.trim()) {
      showToast('يرجى إدخال عنوان الوثيقة', 'warning');
      return;
    }
    const existing = policies.find((p) => p.id === editingDoc.id);
    const cleanedChangeLog = editingDoc.changeLogText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const updatedVersions = [...(existing?.versions || [])];
    if (editingDoc.isNew || !existing || existing.version !== editingDoc.version) {
      updatedVersions.unshift({
        version: editingDoc.version,
        date: todayISO(),
        note: cleanedChangeLog[0] || 'تحديث إصدار الوثيقة',
      });
    }

    const payload = {
      id: editingDoc.id,
      type: editingDoc.type,
      title: editingDoc.title.trim(),
      code: editingDoc.code.trim(),
      version: editingDoc.version.trim() || '1.0',
      previousVersion:
        existing && existing.version !== editingDoc.version
          ? existing.version
          : existing?.previousVersion || null,
      status: editingDoc.status,
      classification: editingDoc.classification,
      owner: editingDoc.owner.trim() || 'مكتب إدارة البيانات',
      targetAudience: editingDoc.targetAudience,
      targetDepartments:
        editingDoc.targetAudience === 'جميع الإدارات' ||
        editingDoc.targetAudience === 'جميع المنسوبين'
          ? ['جميع الإدارات']
          : editingDoc.targetDepartments?.length
          ? editingDoc.targetDepartments
          : ['جميع الإدارات'],
      lastUpdated: todayISO(),
      nextReviewDate: editingDoc.nextReviewDate || todayISO(),
      changeLog: cleanedChangeLog,
      previousDiffSummary: editingDoc.previousDiffSummary,
      currentDiffSummary: editingDoc.currentDiffSummary,
      actionLink: editingDoc.actionLinkLabel.trim()
        ? { label: editingDoc.actionLinkLabel.trim(), targetTab: editingDoc.actionLinkTab }
        : null,
      sections: editingDoc.sections.filter((s) => s.heading.trim() || s.body.trim()),
      versions: updatedVersions,
      acknowledgments:
        existing && existing.version !== editingDoc.version
          ? []
          : existing?.acknowledgments || [],
      questions: existing?.questions || [],
    };

    onSavePolicy(payload);
    setSelectedId(payload.id);
    setEditorOpen(false);
    setDetailTab('content');
  };

  const handleAckClick = (method) => {
    if (!selectedDoc) return;
    const deptName = role === 'leadership' ? 'القيادة العليا' : role === 'dmo' ? 'مكتب إدارة البيانات' : activeDept;
    const signerName =
      role === 'leadership'
        ? 'ممثل القيادة العليا'
        : role === 'dmo'
        ? 'فريق مكتب إدارة البيانات'
        : `ممثل ${activeDept}`;
    onAcknowledge(selectedDoc.id, {
      department: deptName,
      name: signerName,
      role: role === 'leadership' ? 'القيادة العليا' : role === 'dmo' ? 'مكتب إدارة البيانات' : 'مختص بيانات',
      date: todayISO(),
      method,
    });
  };

  const handleSubmitQuestion = (e) => {
    e.preventDefault();
    if (!questionText.trim() || !selectedDoc) return;
    onAskQuestion(selectedDoc.id, {
      id: genId('Q'),
      department: role === 'departments' ? activeDept : 'مكتب إدارة البيانات',
      askedBy: role === 'departments' ? `ممثل ${activeDept}` : 'مستخدم داخلي',
      question: questionText.trim(),
      answer: '',
      status: 'بانتظار الرد',
      date: todayISO(),
    });
    setQuestionText('');
  };

  const coverage = selectedDoc ? computeCoverage(selectedDoc, departments) : null;
  const reviewDays = selectedDoc ? daysBetween(selectedDoc.nextReviewDate) : null;
  const currentDeptAlreadyAcked =
    selectedDoc &&
    (selectedDoc.acknowledgments || []).some(
      (a) =>
        a.department ===
        (role === 'departments'
          ? activeDept
          : role === 'leadership'
          ? 'القيادة العليا'
          : 'مكتب إدارة البيانات')
    );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <SectionHeader
          title="مركز السياسات والخطط وإطار الحوكمة"
          subtitle="نشر السياسات والخطط مع سجل التعديلات، الاستهداف، مؤقت المراجعة الدورية، وتوثيق «تأكيد الاطلاع» والتصدير PDF."
          actions={
            <>
              {role === 'dmo' && (
                <button
                  type="button"
                  onClick={openNewEditor}
                  className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] transition-colors flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة وثيقة / سياسة</span>
                </button>
              )}
              {selectedDoc && (
                <button
                  type="button"
                  onClick={triggerPrint}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>تحميل / طباعة PDF</span>
                </button>
              )}
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar List of Documents */}
        <div className="lg:col-span-4 space-y-3 no-print">
          <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
            {['الكل', 'إطار حوكمة', 'سياسة', 'خطة'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFilterType(type)}
                className={`flex-1 min-w-[68px] py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                  filterType === type
                    ? 'bg-[#0F3D3E] text-white'
                    : 'text-slate-600 hover:bg-[#F6F8F7]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredList.map((doc) => {
              const cov = computeCoverage(doc, departments);
              const active = selectedDoc?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(doc.id);
                    setDetailTab('content');
                  }}
                  className={`w-full text-right rounded-2xl p-4 border transition-all ${
                    active
                      ? 'bg-[#0F3D3E] text-white border-[#0F3D3E] shadow-md'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-[#1B6B68]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        active ? 'bg-white/15 text-teal-50' : 'bg-[#F6F8F7] text-[#1B6B68]'
                      }`}
                    >
                      {doc.type} • v{doc.version}
                    </span>
                    <span
                      className={`text-[11px] ${
                        active ? 'text-teal-100' : 'text-slate-500'
                      }`}
                    >
                      {doc.code}
                    </span>
                  </div>
                  <p className="font-bold text-sm leading-6 mb-2">{doc.title}</p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={active ? 'text-teal-100' : 'text-slate-500'}>
                      {doc.status}
                    </span>
                    {doc.status === 'معتمدة ومنشورة' && (
                      <span
                        className={`font-semibold ${
                          active ? 'text-white' : 'text-[#0F3D3E]'
                        }`}
                      >
                        الوصول: {cov.percent}%
                      </span>
                    )}
                  </div>
                  {doc.status === 'معتمدة ومنشورة' && (
                    <div
                      className={`mt-2 h-1.5 rounded-full overflow-hidden ${
                        active ? 'bg-white/20' : 'bg-slate-100'
                      }`}
                    >
                      <div
                        className={`h-full rounded-full ${
                          active ? 'bg-teal-300' : 'bg-[#1B6B68]'
                        }`}
                        style={{ width: `${cov.percent}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Document Detail & Print Area */}
        <div className="lg:col-span-8">
          {!selectedDoc ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              <BookOpen className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              <p>اختر وثيقة من القائمة لاستعراض تفاصيلها.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Print Header (visible only when printing/saving PDF) */}
              <div className="px-6 pt-6 print:px-0">
                <PrintHeader
                  entityName={entityName}
                  title={selectedDoc.title}
                  meta={[
                    { label: 'رمز الوثيقة', value: selectedDoc.code },
                    { label: 'الإصدار', value: `v${selectedDoc.version}` },
                    { label: 'التصنيف', value: selectedDoc.classification },
                    { label: 'الحالة', value: selectedDoc.status },
                    { label: 'آخر تحديث', value: formatDateAr(selectedDoc.lastUpdated) },
                  ]}
                />
              </div>

              {/* Document Header */}
              <div className="px-6 pb-5 border-b border-slate-100 no-print">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-[#1B6B68] bg-[#F6F8F7] border border-slate-200 px-2.5 py-0.5 rounded-full">
                        {selectedDoc.type} • الإصدار {selectedDoc.version}
                      </span>
                      <StatusBadge status={selectedDoc.status} />
                      <ClassificationBadge level={selectedDoc.classification} />
                    </div>
                    <h3 className="text-xl font-bold text-[#0F3D3E]">{selectedDoc.title}</h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                      <span>المالك: {selectedDoc.owner}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        الفئة المستهدفة: {selectedDoc.targetAudience}
                      </span>
                      <span>آخر تحديث: {formatDateAr(selectedDoc.lastUpdated)}</span>
                    </div>
                  </div>
                  {role === 'dmo' && (
                    <button
                      type="button"
                      onClick={() => openEditEditor(selectedDoc)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-[#F6F8F7] transition-colors flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل / إصدار جديد</span>
                    </button>
                  )}
                </div>

                {/* Review countdown + acknowledgment bar */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                  <div
                    className={`rounded-xl p-3 border text-xs flex items-center gap-2.5 ${
                      reviewDays !== null && reviewDays <= 30
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-[#F6F8F7] border-slate-200 text-slate-700'
                    }`}
                  >
                    <Clock className="w-4 h-4 shrink-0" />
                    <div>
                      <span className="font-bold">المراجعة الدورية القادمة: </span>
                      <span>{formatDateAr(selectedDoc.nextReviewDate)}</span>
                      {reviewDays !== null && (
                        <span className="ms-1 font-semibold">
                          ({reviewDays <= 0 ? 'مستحقة الآن' : `متبقٍ ${reviewDays} يوماً`})
                        </span>
                      )}
                    </div>
                  </div>

                  {selectedDoc.status === 'معتمدة ومنشورة' && (
                    <div className="rounded-xl p-3 border border-teal-200 bg-teal-50/60 text-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#0F3D3E]">نسبة الوصول والاطلاع: </span>
                        <span className="text-[#1B6B68] font-bold">{coverage.percent}%</span>
                        <span className="text-slate-600 ms-1">
                          ({coverage.ackedCount} / {coverage.total})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailTab('acks')}
                        className="text-[#0F3D3E] underline font-semibold"
                      >
                        التفاصيل
                      </button>
                    </div>
                  )}
                </div>

                {/* Sub-tabs */}
                <div className="flex flex-wrap gap-1.5 mt-4 border-b border-slate-100 -mb-5 pb-3">
                  {[
                    { id: 'content', label: 'المحتوى وما الجديد' },
                    { id: 'compare', label: 'المقارنة السريعة للإصدار' },
                    { id: 'acks', label: 'سجل تأكيد الاطلاع' },
                    { id: 'qa', label: `الاستفسارات (${(selectedDoc.questions || []).length})` },
                    ...(selectedDoc.type === 'إطار حوكمة'
                      ? [{ id: 'framework', label: 'مصفوفة RACI والمجالات' }]
                      : []),
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDetailTab(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailTab === t.id
                          ? 'bg-[#0F3D3E] text-white'
                          : 'text-slate-600 hover:bg-[#F6F8F7]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Detail Body */}
              <div className="p-6 space-y-6">
                {/* What's new Change Log (shown in content tab and print) */}
                {(detailTab === 'content' || false) && (selectedDoc.changeLog || []).length > 0 && (
                  <div className="rounded-2xl border border-[#1B6B68]/30 bg-[#F6F8F7] p-4 print-break-inside-avoid">
                    <p className="text-sm font-bold text-[#0F3D3E] mb-2">
                      ما الجديد في الإصدار {selectedDoc.version}؟
                    </p>
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
                      {selectedDoc.changeLog.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {detailTab === 'content' && (
                  <>
                    <div className="space-y-5">
                      {(selectedDoc.sections || []).map((sec, idx) => (
                        <div key={idx} className="print-break-inside-avoid">
                          <h4 className="text-base font-bold text-[#0F3D3E] mb-1.5">
                            {sec.heading}
                          </h4>
                          <p className="text-sm leading-8 text-slate-700 whitespace-pre-line">
                            {sec.body}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Linked practical action button */}
                    {selectedDoc.actionLink && (
                      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                        <div>
                          <p className="text-xs font-bold text-[#0F3D3E]">التطبيق العملي المباشر</p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            انتقل مباشرة إلى النموذج التشغيلي المرتبط بهذه الوثيقة.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(selectedDoc.actionLink.targetTab)}
                          className="px-4 py-2 rounded-xl bg-white border border-[#1B6B68] text-[#0F3D3E] text-xs font-bold hover:bg-[#0F3D3E] hover:text-white transition-colors flex items-center gap-1.5 shrink-0"
                        >
                          <span>{selectedDoc.actionLink.label}</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Acknowledge Buttons */}
                    {selectedDoc.status === 'معتمدة ومنشورة' && (
                      <div className="rounded-2xl border-2 border-[#0F3D3E]/15 bg-[#0F3D3E]/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
                        <div>
                          <p className="text-sm font-bold text-[#0F3D3E]">
                            {currentDeptAlreadyAcked
                              ? `تم تسجيل اطلاعك على الإصدار ${selectedDoc.version}`
                              : 'توثيق الوصول والاطلاع على هذا الإصدار'}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {role === 'departments'
                              ? `يُسجل التأكيد باسم «${activeDept}» ضمن مؤشر نسبة الوصول والاطلاع.`
                              : role === 'leadership'
                              ? 'توثيق الإحاطة التنفيذية بأحدث التعديلات المعتمدة.'
                              : 'يمكنك اختبار تسجيل تأكيد الاطلاع باسم مكتب إدارة البيانات.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAckClick('تأكيد الاطلاع')}
                            disabled={currentDeptAlreadyAcked}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                              currentDeptAlreadyAcked
                                ? 'bg-emerald-100 text-emerald-800 cursor-default'
                                : 'bg-[#0F3D3E] text-white hover:bg-[#1B6B68]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {currentDeptAlreadyAcked ? 'تم تسجيل الاطلاع' : 'تأكيد الاطلاع'}
                            </span>
                          </button>
                          {!currentDeptAlreadyAcked && role === 'departments' && (
                            <button
                              type="button"
                              onClick={() => handleAckClick('تأكيد الاطلاع والتعميم')}
                              className="px-4 py-2 rounded-xl bg-[#1B6B68] text-white text-xs font-bold hover:bg-[#0F3D3E] transition-colors"
                            >
                              تأكيد الاطلاع والتعميم
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Version Control Log */}
                    <div className="pt-4 border-t border-slate-100 print-break-inside-avoid">
                      <h4 className="text-sm font-bold text-[#0F3D3E] mb-3">سجل ضبط الإصدارات</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-right">
                          <thead>
                            <tr className="bg-[#F6F8F7] text-slate-600">
                              <th className="py-2 px-3 rounded-r-lg font-semibold">الإصدار</th>
                              <th className="py-2 px-3 font-semibold">التاريخ</th>
                              <th className="py-2 px-3 rounded-l-lg font-semibold">ملخص التحديث</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(selectedDoc.versions || []).map((v, idx) => (
                              <tr key={idx}>
                                <td className="py-2 px-3 font-bold text-[#0F3D3E]">v{v.version}</td>
                                <td className="py-2 px-3 text-slate-600">{formatDateAr(v.date)}</td>
                                <td className="py-2 px-3 text-slate-700">{v.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                {detailTab === 'compare' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[#0F3D3E] font-bold text-sm">
                      <GitCompare className="w-4 h-4" />
                      <span>مقارنة سريعة بين الإصدار السابق والحالي</span>
                    </div>
                    {!selectedDoc.previousVersion ? (
                      <p className="text-sm text-slate-600 bg-[#F6F8F7] p-4 rounded-xl border border-slate-200">
                        هذا هو الإصدار الأول من الوثيقة، ولا يوجد إصدار سابق للمقارنة.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-xs font-bold text-slate-500 mb-2">
                            الإصدار السابق (v{selectedDoc.previousVersion})
                          </p>
                          <p className="text-sm leading-7 text-slate-700">
                            {selectedDoc.previousDiffSummary || 'لا يوجد ملخص مسجل للإصدار السابق.'}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                          <p className="text-xs font-bold text-emerald-800 mb-2">
                            الإصدار الحالي (v{selectedDoc.version})
                          </p>
                          <p className="text-sm leading-7 text-emerald-950">
                            {selectedDoc.currentDiffSummary || 'راجع بطاقة «ما الجديد في هذا الإصدار».'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'acks' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#0F3D3E]">
                          متابعة نسبة الوصول والاطلاع ({coverage.percent}%)
                        </h4>
                        <p className="text-xs text-slate-500">
                          الإدارات المستهدفة: {coverage.targeted.length} • تم التأكيد: {coverage.ackedCount}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {coverage.targeted.map((dept) => {
                        const ack = (selectedDoc.acknowledgments || []).find(
                          (a) => a.department === dept
                        );
                        return (
                          <div
                            key={dept}
                            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                              ack
                                ? 'bg-emerald-50/60 border-emerald-200'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-800">{dept}</p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {ack
                                  ? `${ack.name} • ${formatDateAr(ack.date)}`
                                  : 'بانتظار تأكيد الاطلاع'}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                ack
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {ack ? ack.method : 'لم يؤكد بعد'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {detailTab === 'qa' && (
                  <div className="space-y-4">
                    <form onSubmit={handleSubmitQuestion} className="space-y-2 no-print">
                      <label className="text-xs font-bold text-[#0F3D3E] block">
                        إرسال استفسار مباشر حول هذه الوثيقة
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={questionText}
                          onChange={(e) => setQuestionText(e.target.value)}
                          placeholder="اكتب سؤالك حول إحدى مواد السياسة أو آلية تطبيقها..."
                          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B68]/40"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-xs font-bold hover:bg-[#1B6B68] transition-colors flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>إرسال</span>
                        </button>
                      </div>
                    </form>

                    {(selectedDoc.questions || []).length === 0 ? (
                      <div className="text-center py-8 text-slate-500 text-sm bg-[#F6F8F7] rounded-xl">
                        <MessageSquare className="w-6 h-6 mx-auto mb-1.5 text-slate-400" />
                        لا توجد استفسارات مسجلة على هذه الوثيقة حتى الآن.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedDoc.questions.map((q) => (
                          <div
                            key={q.id}
                            className="rounded-xl border border-slate-200 p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#0F3D3E]">
                                {q.department} • {q.askedBy}
                              </span>
                              <StatusBadge status={q.status} />
                            </div>
                            <p className="text-sm text-slate-800">{q.question}</p>
                            {q.answer ? (
                              <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-950 leading-6">
                                <span className="font-bold">توضيح مكتب إدارة البيانات: </span>
                                {q.answer}
                              </div>
                            ) : (
                              role === 'dmo' && (
                                <div className="flex gap-2 pt-1">
                                  <input
                                    type="text"
                                    value={answerDrafts[q.id] || ''}
                                    onChange={(e) =>
                                      setAnswerDrafts((prev) => ({
                                        ...prev,
                                        [q.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="اكتب الرد لتحويله إلى توضيح معتمد يظهر للجميع..."
                                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1B6B68]/40"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!answerDrafts[q.id]?.trim()) return;
                                      onAnswerQuestion(selectedDoc.id, q.id, answerDrafts[q.id].trim());
                                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: '' }));
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#1B6B68] text-white text-xs font-bold hover:bg-[#0F3D3E]"
                                  >
                                    اعتماد الرد
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'framework' && selectedDoc.type === 'إطار حوكمة' && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0F3D3E] mb-3">
                        <Layers className="w-4 h-4" />
                        <span>مصفوفة المسؤوليات (RACI) للحوكمة الداخلية</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-right border border-slate-200 rounded-xl overflow-hidden">
                          <thead className="bg-[#0F3D3E] text-white">
                            <tr>
                              <th className="py-2.5 px-3 font-semibold">النشاط</th>
                              <th className="py-2.5 px-2 text-center font-semibold">اللجنة</th>
                              <th className="py-2.5 px-2 text-center font-semibold">مكتب البيانات</th>
                              <th className="py-2.5 px-2 text-center font-semibold">مالك البيانات</th>
                              <th className="py-2.5 px-2 text-center font-semibold">مختص البيانات</th>
                              <th className="py-2.5 px-2 text-center font-semibold">تقنية المعلومات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {RACI_MATRIX.map((row, idx) => (
                              <tr key={idx} className="hover:bg-[#F6F8F7]">
                                <td className="py-2.5 px-3 font-semibold text-slate-800">
                                  {row.activity}
                                </td>
                                {[row.committee, row.dmo, row.owner, row.steward, row.it].map(
                                  (val, i) => (
                                    <td key={i} className="py-2.5 px-2 text-center">
                                      <span
                                        className={`inline-block min-w-[30px] px-1.5 py-0.5 rounded font-bold ${
                                          val.includes('A')
                                            ? 'bg-[#0F3D3E] text-white'
                                            : val.includes('R')
                                            ? 'bg-teal-100 text-teal-900'
                                            : val === 'C'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {val}
                                      </span>
                                    </td>
                                  )
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-2">
                        R: منفّذ • A: معتمد ومسؤول نهائي • C: مُستشار • I: مُطلَع
                      </p>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-[#0F3D3E] mb-3">
                        المرجعية الوطنية: المجالات الـ 14 لإدارة البيانات
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {NDMO_DOMAINS.map((d) => (
                          <div
                            key={d.code}
                            className="rounded-xl border border-slate-200 bg-[#F6F8F7] p-2.5"
                          >
                            <span className="text-[10px] font-bold text-[#1B6B68] block">
                              {d.code}
                            </span>
                            <span className="text-xs font-semibold text-[#0F3D3E]">{d.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Policy Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingDoc?.isNew ? 'إنشاء وثيقة / سياسة جديدة' : 'تحديث الوثيقة وإصدار نسخة جديدة'}
        maxWidth="max-w-3xl"
      >
        {editingDoc && (
          <form onSubmit={handleSaveEditor} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 block mb-1">عنوان الوثيقة</label>
                <input
                  type="text"
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B68]/40"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">النوع</label>
                <select
                  value={editingDoc.type}
                  onChange={(e) => setEditingDoc({ ...editingDoc, type: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="سياسة">سياسة</option>
                  <option value="خطة">خطة</option>
                  <option value="إطار حوكمة">إطار حوكمة</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">رمز الوثيقة</label>
                <input
                  type="text"
                  value={editingDoc.code}
                  onChange={(e) => setEditingDoc({ ...editingDoc, code: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">رقم الإصدار</label>
                <input
                  type="text"
                  value={editingDoc.version}
                  onChange={(e) => setEditingDoc({ ...editingDoc, version: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">التصنيف</label>
                <select
                  value={editingDoc.classification}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, classification: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="عام">عام</option>
                  <option value="مقيد">مقيد</option>
                  <option value="سري">سري</option>
                  <option value="سري للغاية">سري للغاية</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">الحالة</label>
                <select
                  value={editingDoc.status}
                  onChange={(e) => setEditingDoc({ ...editingDoc, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="مسودة قيد المراجعة">مسودة قيد المراجعة</option>
                  <option value="معتمدة ومنشورة">معتمدة ومنشورة</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">الفئة المستهدفة بالإشعار</label>
                <select
                  value={editingDoc.targetAudience}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, targetAudience: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {TARGET_AUDIENCES.map((aud) => (
                    <option key={aud} value={aud}>
                      {aud}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">المالك</label>
                <input
                  type="text"
                  value={editingDoc.owner}
                  onChange={(e) => setEditingDoc({ ...editingDoc, owner: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">موعد المراجعة القادمة</label>
                <input
                  type="date"
                  value={editingDoc.nextReviewDate}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, nextReviewDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                ملخص «ما الجديد في هذا الإصدار؟» (سطر لكل بند)
              </label>
              <textarea
                rows={3}
                value={editingDoc.changeLogText}
                onChange={(e) =>
                  setEditingDoc({ ...editingDoc, changeLogText: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  ملخص النص السابق (للمقارنة السريعة)
                </label>
                <textarea
                  rows={2}
                  value={editingDoc.previousDiffSummary}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, previousDiffSummary: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  ملخص النص الحالي بعد التعديل
                </label>
                <textarea
                  rows={2}
                  value={editingDoc.currentDiffSummary}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, currentDiffSummary: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#0F3D3E]">المواد والأقسام</label>
                <button
                  type="button"
                  onClick={() =>
                    setEditingDoc({
                      ...editingDoc,
                      sections: [
                        ...editingDoc.sections,
                        { heading: `${editingDoc.sections.length + 1}. قسم جديد`, body: '' },
                      ],
                    })
                  }
                  className="text-xs font-bold text-[#1B6B68] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> إضافة مادة / قسم
                </button>
              </div>
              {editingDoc.sections.map((sec, idx) => (
                <div key={idx} className="border border-slate-200 rounded-xl p-3 bg-[#F6F8F7] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={sec.heading}
                      onChange={(e) => {
                        const next = [...editingDoc.sections];
                        next[idx] = { ...next[idx], heading: e.target.value };
                        setEditingDoc({ ...editingDoc, sections: next });
                      }}
                      placeholder="عنوان المادة أو القسم"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
                    />
                    {editingDoc.sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingDoc({
                            ...editingDoc,
                            sections: editingDoc.sections.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={sec.body}
                    onChange={(e) => {
                      const next = [...editingDoc.sections];
                      next[idx] = { ...next[idx], body: e.target.value };
                      setEditingDoc({ ...editingDoc, sections: next });
                    }}
                    placeholder="نص المادة..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
              >
                حفظ ونشر التحديث
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// ============================================================
// لوحة مهام الإدارات (TasksView)
// ============================================================

function TasksView({
  tasks,
  departments,
  role,
  activeDept,
  onAddTask,
  onUpdateTask,
}) {
  const [filterDept, setFilterDept] = useState(role === 'departments' ? activeDept : 'الكل');
  const [filterStatus, setFilterStatus] = useState('الكل');
  const [addOpen, setAddOpen] = useState(false);
  const [evidenceDrafts, setEvidenceDrafts] = useState({});
  const [form, setForm] = useState({
    title: '',
    department: departments[0],
    assignee: '',
    dueDate: addDaysISO(14),
    priority: 'متوسطة',
    linkedPolicy: 'FRM-DG-001',
    notes: '',
  });

  const visibleTasks = tasks.filter((t) => {
    const deptOk =
      role === 'departments'
        ? t.department === activeDept
        : filterDept === 'الكل' || t.department === filterDept;
    const statusOk = filterStatus === 'الكل' || t.status === filterStatus;
    return deptOk && statusOk;
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onAddTask({
      id: genId('TSK'),
      ...form,
      title: form.title.trim(),
      status: 'جديد',
      evidenceNote: '',
    });
    setForm({
      title: '',
      department: departments[0],
      assignee: '',
      dueDate: addDaysISO(14),
      priority: 'متوسطة',
      linkedPolicy: 'FRM-DG-001',
      notes: '',
    });
    setAddOpen(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="لوحة مهام الإدارات"
        subtitle="توضيح المطلوب العملي من كل إدارة بلغة مباشرة، مع تاريخ الاستحقاق وحالة الاعتماد."
        actions={
          role === 'dmo' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إسناد مهمة جديدة</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3">
        {role !== 'departments' && (
          <select
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            <option value="الكل">جميع الإدارات</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          {['الكل', 'جديد', 'قيد التنفيذ', 'بانتظار اعتماد المكتب', 'متأخر', 'مكتمل'].map(
            (st) => (
              <option key={st} value={st}>
                {st}
              </option>
            )
          )}
        </select>
      </div>

      {visibleTasks.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="لا توجد مهام مطابقة للتصفية الحالية"
          description="يمكن لمكتب إدارة البيانات إسناد مهام جديدة للإدارات من الزر أعلاه."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleTasks.map((task) => (
            <div
              key={task.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-[11px] font-bold text-[#1B6B68] bg-[#F6F8F7] px-2.5 py-0.5 rounded-full border border-slate-200">
                    {task.department} • {task.linkedPolicy}
                  </span>
                  <StatusBadge status={task.status} />
                </div>
                <h3 className="text-sm font-bold text-[#0F3D3E] leading-6">{task.title}</h3>
                {task.notes && <p className="text-xs text-slate-600 mt-1.5 leading-5">{task.notes}</p>}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-3">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    الاستحقاق: {formatDateAr(task.dueDate)}
                  </span>
                  <span>المسؤول: {task.assignee || 'غير محدد'}</span>
                  <span>الأولوية: {task.priority}</span>
                </div>
                {task.evidenceNote && (
                  <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <span className="font-bold">الدليل / التحديث المسجل: </span>
                    {task.evidenceNote}
                  </div>
                )}
              </div>

              {role !== 'leadership' && task.status !== 'مكتمل' && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <input
                    type="text"
                    value={evidenceDrafts[task.id] || ''}
                    onChange={(e) =>
                      setEvidenceDrafts((p) => ({ ...p, [task.id]: e.target.value }))
                    }
                    placeholder="أضف ملاحظة تنفيذ أو رابط/اسم دليل..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    {role === 'departments' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTask(task.id, {
                              status: 'قيد التنفيذ',
                              evidenceNote: evidenceDrafts[task.id] || task.evidenceNote,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200"
                        >
                          بدء التنفيذ
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTask(task.id, {
                              status: 'بانتظار اعتماد المكتب',
                              evidenceNote:
                                evidenceDrafts[task.id] || task.evidenceNote,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#0F3D3E] text-white text-xs font-bold hover:bg-[#1B6B68]"
                        >
                          رفع لاعتماد المكتب
                        </button>
                      </>
                    )}
                    {role === 'dmo' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTask(task.id, {
                            status: 'مكتمل',
                            evidenceNote:
                              evidenceDrafts[task.id] || task.evidenceNote,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد وإغلاق</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إسناد مهمة جديدة لإدارة">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">عنوان المهمة</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة المسؤولة</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المكلف بالتنفيذ</label>
              <input
                type="text"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">تاريخ الاستحقاق</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الأولوية</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="عالية">عالية</option>
                <option value="متوسطة">متوسطة</option>
                <option value="عادية">عادية</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رمز الوثيقة المرتبطة</label>
              <input
                type="text"
                value={form.linkedPolicy}
                onChange={(e) => setForm({ ...form, linkedPolicy: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">تفاصيل وملاحظات</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              حفظ وإسناد
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// دليل أصول البيانات ونقل العهدة (AssetsView)
// ============================================================

function AssetsView({
  assets,
  departments,
  role,
  onAddAsset,
  onTransferCustody,
}) {
  const [search, setSearch] = useState('');
  const [clsFilter, setClsFilter] = useState('الكل');
  const [addOpen, setAddOpen] = useState(false);
  const [handoverAsset, setHandoverAsset] = useState(null);
  const [handoverForm, setHandoverForm] = useState({
    newSteward: '',
    newBackup: '',
    reason: 'انتقال إلى إدارة أخرى',
  });

  const [form, setForm] = useState({
    name: '',
    department: departments[0],
    classification: 'مقيد',
    criticality: 'متوسط',
    owner: '',
    steward: '',
    backupSteward: '',
    systemName: '',
    ndcStatus: 'قيد المراجعة',
  });

  const filtered = assets.filter((a) => {
    const q = search.trim();
    const matchQ =
      !q ||
      a.name.includes(q) ||
      a.department.includes(q) ||
      a.owner.includes(q) ||
      a.steward.includes(q);
    const matchCls = clsFilter === 'الكل' || a.classification === clsFilter;
    return matchQ && matchCls;
  });

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onAddAsset({
      id: genId('AST'),
      ...form,
      name: form.name.trim(),
      backupSteward: form.backupSteward.trim() || 'غير محدد',
      lastReviewed: todayISO(),
      handoverHistory: [],
    });
    setAddOpen(false);
    setForm({
      name: '',
      department: departments[0],
      classification: 'مقيد',
      criticality: 'متوسط',
      owner: '',
      steward: '',
      backupSteward: '',
      systemName: '',
      ndcStatus: 'قيد المراجعة',
    });
  };

  const handleHandoverSubmit = (e) => {
    e.preventDefault();
    if (!handoverAsset || !handoverForm.newSteward.trim()) return;
    onTransferCustody(handoverAsset.id, {
      fromSteward: handoverAsset.steward,
      toSteward: handoverForm.newSteward.trim(),
      newBackup: handoverForm.newBackup.trim() || handoverAsset.backupSteward,
      reason: handoverForm.reason,
      date: todayISO(),
    });
    setHandoverAsset(null);
    setHandoverForm({ newSteward: '', newBackup: '', reason: 'انتقال إلى إدارة أخرى' });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="دليل أصول البيانات ومالكيها ونقل العهدة"
        subtitle="خريطة داخلية موحدة لمعرفة أين توجد البيانات، من يملكها، ومن المختص والبديل المسؤول عنها."
        actions={
          role !== 'leadership' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل أصل بيانات</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الأصل، الإدارة، المالك، أو مختص البيانات..."
            className="w-full rounded-xl border border-slate-300 pr-9 pl-3 py-2 text-sm"
          />
        </div>
        <select
          value={clsFilter}
          onChange={(e) => setClsFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
        >
          <option value="الكل">جميع التصنيفات</option>
          {CLASSIFICATION_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Database}
          title="لا توجد أصول مطابقة لبحثك"
          description="جرّب تغيير كلمات البحث أو مستوى التصنيف."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F6F8F7] text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">أصل البيانات / النظام</th>
                  <th className="py-3 px-3 font-bold">الإدارة</th>
                  <th className="py-3 px-3 font-bold">التصنيف</th>
                  <th className="py-3 px-3 font-bold">مالك البيانات</th>
                  <th className="py-3 px-3 font-bold">مختص البيانات</th>
                  <th className="py-3 px-3 font-bold">البديل</th>
                  <th className="py-3 px-3 font-bold">فهرس البيانات</th>
                  <th className="py-3 px-3 font-bold text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F6F8F7]/60">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0F3D3E] text-sm">{a.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {a.systemName} • الأهمية: {a.criticality}
                      </p>
                      {(a.handoverHistory || []).length > 0 && (
                        <p className="text-[11px] text-teal-700 mt-1">
                          آخر نقل عهدة: {formatDateAr(a.handoverHistory[0].date)} (من{' '}
                          {a.handoverHistory[0].fromSteward} إلى {a.handoverHistory[0].toSteward})
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">{a.department}</td>
                    <td className="py-3 px-3">
                      <ClassificationBadge level={a.classification} />
                    </td>
                    <td className="py-3 px-3 text-slate-700">{a.owner}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{a.steward}</td>
                    <td className="py-3 px-3">
                      <span
                        className={
                          a.backupSteward === 'غير محدد'
                            ? 'text-rose-600 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {a.backupSteward}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={a.ndcStatus} />
                    </td>
                    <td className="py-3 px-3 text-center">
                      {role !== 'leadership' && (
                        <button
                          type="button"
                          onClick={() => {
                            setHandoverAsset(a);
                            setHandoverForm({
                              newSteward: '',
                              newBackup: a.backupSteward === 'غير محدد' ? '' : a.backupSteward,
                              reason: 'انتقال إلى إدارة أخرى',
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F3D3E]/5 border border-[#0F3D3E]/20 text-[#0F3D3E] hover:bg-[#0F3D3E] hover:text-white transition-colors font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>نقل العهدة</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Asset Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="تسجيل أصل بيانات جديد">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">اسم أصل البيانات</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">النظام / المصدر</label>
              <input
                type="text"
                value={form.systemName}
                onChange={(e) => setForm({ ...form, systemName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة المالكة</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">التصنيف</label>
              <select
                value={form.classification}
                onChange={(e) => setForm({ ...form, classification: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {CLASSIFICATION_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الأهمية</label>
              <select
                value={form.criticality}
                onChange={(e) => setForm({ ...form, criticality: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="حرج">حرج</option>
                <option value="متوسط">متوسط</option>
                <option value="عادي">عادي</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">مالك البيانات</label>
              <input
                type="text"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">مختص البيانات</label>
              <input
                type="text"
                value={form.steward}
                onChange={(e) => setForm({ ...form, steward: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المختص البديل</label>
              <input
                type="text"
                value={form.backupSteward}
                onChange={(e) => setForm({ ...form, backupSteward: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              حفظ في الدليل
            </button>
          </div>
        </form>
      </Modal>

      {/* Handover Custody Modal */}
      <Modal
        open={Boolean(handoverAsset)}
        onClose={() => setHandoverAsset(null)}
        title="تسليم ونقل عهدة مختص البيانات"
      >
        {handoverAsset && (
          <form onSubmit={handleHandoverSubmit} className="space-y-4">
            <div className="bg-[#F6F8F7] border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
              <p className="font-bold text-[#0F3D3E]">{handoverAsset.name}</p>
              <p className="mt-0.5">
                المختص الحالي: <strong>{handoverAsset.steward}</strong> • الإدارة:{' '}
                {handoverAsset.department}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  اسم مختص البيانات الجديد
                </label>
                <input
                  type="text"
                  value={handoverForm.newSteward}
                  onChange={(e) =>
                    setHandoverForm({ ...handoverForm, newSteward: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  اسم المختص البديل (تحديث اختياري)
                </label>
                <input
                  type="text"
                  value={handoverForm.newBackup}
                  onChange={(e) =>
                    setHandoverForm({ ...handoverForm, newBackup: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">سبب نقل العهدة</label>
              <select
                value={handoverForm.reason}
                onChange={(e) => setHandoverForm({ ...handoverForm, reason: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="انتقال إلى إدارة أخرى">انتقال إلى إدارة أخرى</option>
                <option value="مغادرة العمل / تقاعد">مغادرة العمل / تقاعد</option>
                <option value="إعادة توزيع المهام">إعادة توزيع المهام</option>
                <option value="تكليف مؤقت أثناء إجازة">تكليف مؤقت أثناء إجازة</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setHandoverAsset(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
              >
                توثيق نقل العهدة
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// ============================================================
// قاموس المصطلحات والمؤشرات (GlossaryView)
// ============================================================

function GlossaryView({ glossary, departments, role, onAddTerm }) {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    term: '',
    category: 'مؤشر تنفيذي',
    definition: '',
    formula: '',
    sourceSystem: '',
    ownerDept: departments[0],
    status: 'قيد المراجعة',
  });

  const filtered = glossary.filter((g) => {
    const q = search.trim();
    if (!q) return true;
    return (
      g.term.includes(q) ||
      g.definition.includes(q) ||
      g.ownerDept.includes(q) ||
      g.sourceSystem.includes(q)
    );
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.term.trim() || !form.definition.trim()) return;
    onAddTerm({
      id: genId('GLS'),
      ...form,
      term: form.term.trim(),
      status: role === 'dmo' ? form.status : 'قيد المراجعة',
      lastUpdated: todayISO(),
    });
    setAddOpen(false);
    setForm({
      term: '',
      category: 'مؤشر تنفيذي',
      definition: '',
      formula: '',
      sourceSystem: '',
      ownerDept: departments[0],
      status: 'قيد المراجعة',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="قاموس المصطلحات والمؤشرات الموحّد"
        subtitle="مرجع واحد لتعريفات المؤشرات ومعادلاتها ومصدرها الرسمي لتجنب تضارب الأرقام بين التقارير."
        actions={
          role !== 'leadership' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مصطلح / مؤشر</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن مؤشر أو مصطلح أو نظام مرجعي..."
            className="w-full rounded-xl border border-slate-300 pr-9 pl-3 py-2 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={BookMarked} title="لا توجد مصطلحات مطابقة" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-[#1B6B68]">{item.category}</span>
                  <h3 className="text-base font-bold text-[#0F3D3E] mt-0.5">{item.term}</h3>
                </div>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-sm text-slate-700 leading-7">{item.definition}</p>
              {item.formula && (
                <div className="bg-[#F6F8F7] border border-slate-200 rounded-xl p-3 text-xs">
                  <span className="font-bold text-[#0F3D3E] block mb-0.5">معادلة الاحتساب:</span>
                  <span className="text-slate-700">{item.formula}</span>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                <span>المصدر المرجعي: <strong className="text-slate-700">{item.sourceSystem}</strong></span>
                <span>المالك: {item.ownerDept} • {formatDateAr(item.lastUpdated)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إضافة مصطلح أو مؤشر للقاموس الموحد">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">اسم المصطلح / المؤشر</label>
              <input
                type="text"
                value={form.term}
                onChange={(e) => setForm({ ...form, term: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الفئة</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="مؤشر تنفيذي">مؤشر تنفيذي</option>
                <option value="مؤشر حوكمة">مؤشر حوكمة</option>
                <option value="مصطلح تشغيلي">مصطلح تشغيلي</option>
                <option value="مصطلح مالي">مصطلح مالي</option>
                <option value="مؤشر موارد بشرية">مؤشر موارد بشرية</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">التعريف المعتمد</label>
            <textarea
              rows={3}
              value={form.definition}
              onChange={(e) => setForm({ ...form, definition: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">معادلة الاحتساب (إن وجدت)</label>
            <input
              type="text"
              value={form.formula}
              onChange={(e) => setForm({ ...form, formula: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">النظام المرجعي الوحيد</label>
              <input
                type="text"
                value={form.sourceSystem}
                onChange={(e) => setForm({ ...form, sourceSystem: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة المالكة</label>
              <select
                value={form.ownerDept}
                onChange={(e) => setForm({ ...form, ownerDept: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              حفظ في القاموس
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// بوابة تبادل البيانات الداخلي (SharingView)
// ============================================================

const STAGES = [
  { step: 1, label: 'تقديم الطلب' },
  { step: 2, label: 'موافقة مالك البيانات' },
  { step: 3, label: 'تحقق مكتب البيانات' },
  { step: 4, label: 'توثيق التسليم' },
];

function SharingView({
  requests,
  departments,
  assets,
  role,
  activeDept,
  onAddRequest,
  onAdvanceStage,
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    requestingDept: role === 'departments' ? activeDept : departments[3],
    ownerDept: departments[0],
    assetName: assets[0]?.name || '',
    classification: 'مقيد',
    purpose: '',
    expiryDate: addDaysISO(90),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.purpose.trim()) return;
    onAddRequest({
      id: genId('SHR'),
      ...form,
      title: form.title.trim(),
      stage: 2,
      createdDate: todayISO(),
      notes: 'تم تسجيل الطلب وتحويله لمالك البيانات للموافقة.',
    });
    setAddOpen(false);
    setForm({
      title: '',
      requestingDept: role === 'departments' ? activeDept : departments[3],
      ownerDept: departments[0],
      assetName: assets[0]?.name || '',
      classification: 'مقيد',
      purpose: '',
      expiryDate: addDaysISO(90),
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="بوابة تبادل البيانات الداخلي بين الإدارات"
        subtitle="مسار موثّق من 4 مراحل: طلب الإدارة، موافقة مالك البيانات، تحقق مكتب إدارة البيانات، وتوثيق التسليم."
        actions={
          role !== 'leadership' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>طلب تبادل بيانات داخلي</span>
            </button>
          )
        }
      />

      <div className="space-y-4">
        {requests.map((req) => (
          <div
            key={req.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-[11px] font-bold text-[#1B6B68] bg-[#F6F8F7] border border-slate-200 px-2.5 py-0.5 rounded-full">
                    {req.id}
                  </span>
                  <ClassificationBadge level={req.classification} />
                </div>
                <h3 className="text-base font-bold text-[#0F3D3E]">{req.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  من: <strong className="text-slate-700">{req.ownerDept}</strong> • إلى:{' '}
                  <strong className="text-slate-700">{req.requestingDept}</strong> • الأصل:{' '}
                  {req.assetName}
                </p>
              </div>
              <span className="text-xs text-slate-500">
                ينتهي الاستخدام: {formatDateAr(req.expiryDate)}
              </span>
            </div>

            <p className="text-sm text-slate-700 bg-[#F6F8F7] rounded-xl p-3 border border-slate-100">
              <strong className="text-[#0F3D3E]">الغرض: </strong>
              {req.purpose}
            </p>

            {/* 4-stage pipeline */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STAGES.map((st) => {
                const done = req.stage > st.step || (req.stage === 4 && st.step === 4);
                const current = req.stage === st.step && req.stage < 4;
                return (
                  <div
                    key={st.step}
                    className={`rounded-xl border p-2.5 text-xs flex items-center gap-2 ${
                      done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold'
                        : current
                        ? 'bg-[#0F3D3E] border-[#0F3D3E] text-white font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    ) : (
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0 ${
                          current ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {st.step}
                      </span>
                    )}
                    <span className="leading-tight">{st.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-600">{req.notes}</p>
              {role !== 'leadership' && req.stage < 4 && (
                <button
                  type="button"
                  onClick={() => onAdvanceStage(req.id)}
                  className="px-3.5 py-2 rounded-xl bg-[#0F3D3E] text-white text-xs font-bold hover:bg-[#1B6B68] flex items-center gap-1.5"
                >
                  <span>
                    {req.stage === 2
                      ? 'اعتماد مالك البيانات والرفع للمكتب'
                      : 'إتمام التحقق وتوثيق التسليم'}
                  </span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="تقديم طلب تبادل بيانات داخلي">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">عنوان الطلب</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة الطالبة</label>
              <select
                value={form.requestingDept}
                onChange={(e) => setForm({ ...form, requestingDept: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة المالكة للبيانات</label>
              <select
                value={form.ownerDept}
                onChange={(e) => setForm({ ...form, ownerDept: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 block mb-1">أصل البيانات المطلوب</label>
              <input
                type="text"
                value={form.assetName}
                onChange={(e) => setForm({ ...form, assetName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">التصنيف</label>
              <select
                value={form.classification}
                onChange={(e) => setForm({ ...form, classification: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {CLASSIFICATION_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">الغرض من الاستخدام</label>
            <textarea
              rows={3}
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">تاريخ انتهاء الاستخدام</label>
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              إرسال الطلب
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// بوابة فحص ما قبل الإطلاق (PreLaunchView)
// ============================================================

function PreLaunchView({
  checks,
  departments,
  role,
  activeDept,
  onAddCheck,
  onApproveCheck,
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    projectName: '',
    department: role === 'departments' ? activeDept : departments[0],
    projectType: 'استبانة',
    hasPersonalData: false,
    involvesVendor: false,
    hasSensitiveData: false,
    storageLocation: 'سحابة داخلية معتمدة',
    retentionDefined: true,
  });

  const calcRisk = (f) => {
    let score = 0;
    if (f.hasPersonalData) score += 1;
    if (f.involvesVendor) score += 2;
    if (f.hasSensitiveData) score += 2;
    if (f.storageLocation === 'خوادم مورد خارجي') score += 2;
    if (!f.retentionDefined) score += 1;
    if (score >= 4) return { level: 'مرتفع', status: 'يتطلب مراجعة تفصيلية' };
    if (score >= 2) return { level: 'متوسط', status: 'قيد المراجعة' };
    return { level: 'منخفض', status: 'معتمد للإطلاق' };
  };

  const previewRisk = calcRisk(form);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.projectName.trim()) return;
    const r = calcRisk(form);
    onAddCheck({
      id: genId('PLC'),
      ...form,
      projectName: form.projectName.trim(),
      submittedBy: role === 'departments' ? `ممثل ${activeDept}` : 'مكتب إدارة البيانات',
      date: todayISO(),
      riskLevel: r.level,
      status: r.status,
      dmoComment:
        r.level === 'منخفض'
          ? 'تم الفحص المبدئي ولا توجد مخاطر جوهرية تعيق الإطلاق.'
          : 'يُوصى باستكمال مراجعة الخصوصية ومكان التخزين مع مكتب إدارة البيانات قبل الإطلاق.',
    });
    setAddOpen(false);
    setForm({
      projectName: '',
      department: role === 'departments' ? activeDept : departments[0],
      projectType: 'استبانة',
      hasPersonalData: false,
      involvesVendor: false,
      hasSensitiveData: false,
      storageLocation: 'سحابة داخلية معتمدة',
      retentionDefined: true,
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="بوابة فحص ما قبل الإطلاق (المشاريع والاستبانات)"
        subtitle="فحص سريع قبل إطلاق أي نظام، تطبيق، عقد مورد، أو استبانة تجمع بيانات للتحقق المبكر من الخصوصية والتخزين."
        actions={
          role !== 'leadership' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>بدء فحص سريع (دقيقتان)</span>
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {checks.map((c) => (
          <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold text-[#1B6B68]">{c.projectType} • {c.department}</span>
                <h3 className="text-base font-bold text-[#0F3D3E] mt-0.5">{c.projectName}</h3>
              </div>
              <StatusBadge status={c.status} />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                مستوى المخاطر: <strong>{c.riskLevel}</strong>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                بيانات شخصية: {c.hasPersonalData ? 'نعم' : 'لا'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                مورد خارجي: {c.involvesVendor ? 'نعم' : 'لا'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                التخزين: {c.storageLocation}
              </span>
            </div>

            <div className="bg-[#F6F8F7] border border-slate-200 rounded-xl p-3 text-xs text-slate-700 leading-6">
              <strong className="text-[#0F3D3E]">توجيه مكتب إدارة البيانات: </strong>
              {c.dmoComment}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              <span>{c.submittedBy} • {formatDateAr(c.date)}</span>
              {role === 'dmo' && c.status !== 'معتمد للإطلاق' && (
                <button
                  type="button"
                  onClick={() => onApproveCheck(c.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800 flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>اعتماد الإطلاق</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="نموذج فحص ما قبل الإطلاق">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">اسم المشروع / الاستبانة</label>
              <input
                type="text"
                value={form.projectName}
                onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">النوع</label>
              <select
                value={form.projectType}
                onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="استبانة">استبانة</option>
                <option value="نظام / تطبيق">نظام / تطبيق</option>
                <option value="عقد مورد">عقد مورد</option>
                <option value="منصة داخلية">منصة داخلية</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة صاحبة المبادرة</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">مكان تخزين البيانات</label>
              <select
                value={form.storageLocation}
                onChange={(e) => setForm({ ...form, storageLocation: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="سحابة داخلية معتمدة">سحابة داخلية معتمدة</option>
                <option value="مركز بيانات محلي داخل المملكة">مركز بيانات محلي داخل المملكة</option>
                <option value="خوادم مورد خارجي">خوادم مورد خارجي</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 bg-[#F6F8F7] border border-slate-200 rounded-xl p-4 text-sm">
            {[
              { key: 'hasPersonalData', label: 'هل يجمع المشروع بيانات شخصية (اسم، هوية، بريد، جوال)؟' },
              { key: 'involvesVendor', label: 'هل يشارك مورد أو جهة خارجية في معالجة البيانات؟' },
              { key: 'hasSensitiveData', label: 'هل يشمل بيانات حساسة (صحية، مالية، أو صلاحيات وصول)؟' },
              { key: 'retentionDefined', label: 'هل تم تحديد مدة الاحتفاظ بالبيانات وآلية إتلافها؟' },
            ].map((q) => (
              <label key={q.key} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form[q.key])}
                  onChange={(e) => setForm({ ...form, [q.key]: e.target.checked })}
                  className="w-4 h-4 accent-[#0F3D3E]"
                />
                <span className="text-xs font-medium text-slate-800">{q.label}</span>
              </label>
            ))}
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs flex items-center justify-between">
            <span className="font-bold text-[#0F3D3E] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              التقييم الفوري المتوقع:
            </span>
            <StatusBadge status={previewRisk.level} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              إرسال الفحص
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// سجل الاستثناءات المؤقتة (ExceptionsView)
// ============================================================

function ExceptionsView({
  exceptions,
  departments,
  role,
  activeDept,
  onAddException,
  onCloseException,
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    department: role === 'departments' ? activeDept : departments[0],
    assetName: '',
    policyRef: 'POL-DC-002',
    reason: '',
    compensatingControl: '',
    expiryDate: addDaysISO(60),
    approvedBy: 'لجنة حوكمة البيانات',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.compensatingControl.trim()) return;
    const rem = daysBetween(form.expiryDate);
    onAddException({
      id: genId('EXC'),
      ...form,
      title: form.title.trim(),
      status: rem !== null && rem <= 30 ? 'نشط - قريب من الانتهاء' : 'نشط',
    });
    setAddOpen(false);
    setForm({
      title: '',
      department: role === 'departments' ? activeDept : departments[0],
      assetName: '',
      policyRef: 'POL-DC-002',
      reason: '',
      compensatingControl: '',
      expiryDate: addDaysISO(60),
      approvedBy: 'لجنة حوكمة البيانات',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="سجل الاستثناءات المؤقتة"
        subtitle="توثيق الحالات الداخلية التي يتعذر تطبيق ضابط معين عليها مؤقتاً، مع ضوابط بديلة وموعد انتهاء واضح."
        actions={
          role !== 'leadership' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل استثناء مؤقت</span>
            </button>
          )
        }
      />

      <div className="space-y-4">
        {exceptions.map((exc) => {
          const rem = daysBetween(exc.expiryDate);
          const urgent = exc.status !== 'مُغلق' && rem !== null && rem <= 30;
          return (
            <div
              key={exc.id}
              className={`bg-white rounded-2xl p-5 shadow-sm border space-y-3 ${
                urgent ? 'border-orange-300' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold text-[#1B6B68]">{exc.id} • {exc.policyRef}</span>
                    <StatusBadge status={exc.status} />
                  </div>
                  <h3 className="text-base font-bold text-[#0F3D3E]">{exc.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {exc.department} • الأصل: {exc.assetName} • الاعتماد: {exc.approvedBy}
                  </p>
                </div>
                {exc.status !== 'مُغلق' && (
                  <div
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                      urgent
                        ? 'bg-orange-50 text-orange-800 border border-orange-200'
                        : 'bg-[#F6F8F7] text-[#0F3D3E] border border-slate-200'
                    }`}
                  >
                    {urgent && <AlertTriangle className="w-3.5 h-3.5" />}
                    <span>
                      {rem === null
                        ? '—'
                        : rem <= 0
                        ? 'منتهي الصلاحية'
                        : `متبقٍ ${rem} يوماً`}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#F6F8F7] rounded-xl p-3 border border-slate-100">
                  <span className="font-bold text-[#0F3D3E] block mb-1">مبرر الاستثناء:</span>
                  <span className="text-slate-700 leading-6">{exc.reason}</span>
                </div>
                <div className="bg-emerald-50/50 rounded-xl p-3 border border-emerald-100">
                  <span className="font-bold text-emerald-900 block mb-1">الضابط البديل المؤقت:</span>
                  <span className="text-emerald-950 leading-6">{exc.compensatingControl}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span>تاريخ الانتهاء المعتمد: {formatDateAr(exc.expiryDate)}</span>
                {role === 'dmo' && exc.status !== 'مُغلق' && (
                  <button
                    type="button"
                    onClick={() => onCloseException(exc.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0F3D3E] text-white font-bold hover:bg-[#1B6B68] flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>إغلاق الاستثناء</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="تسجيل استثناء مؤقت جديد">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">عنوان الاستثناء</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الإدارة</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الأصل / النظام</label>
              <input
                type="text"
                value={form.assetName}
                onChange={(e) => setForm({ ...form, assetName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">تاريخ الانتهاء</label>
              <input
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">المبرر التشغيلي</label>
            <textarea
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">الضابط البديل المؤقت</label>
            <textarea
              rows={2}
              value={form.compensatingControl}
              onChange={(e) => setForm({ ...form, compensatingControl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              حفظ الاستثناء
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// متابعة قرارات لجنة الحوكمة (DecisionsView)
// ============================================================

function DecisionsView({ decisions, role, onAddDecision, onCompleteDecision }) {
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    meetingNo: 'الاجتماع السادس - 2026',
    owner: 'مكتب إدارة البيانات',
    targetDate: addDaysISO(21),
    summary: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onAddDecision({
      id: genId('DEC'),
      ...form,
      title: form.title.trim(),
      date: todayISO(),
      status: 'قيد التنفيذ',
    });
    setAddOpen(false);
    setForm({
      title: '',
      meetingNo: 'الاجتماع السادس - 2026',
      owner: 'مكتب إدارة البيانات',
      targetDate: addDaysISO(21),
      summary: '',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="متابعة قرارات لجنة حوكمة البيانات"
        subtitle="تحويل مخرجات اجتماعات اللجنة إلى قرارات مسندة بمالك وتاريخ إنجاز مستهدف حتى الإغلاق."
        actions={
          role === 'dmo' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-semibold hover:bg-[#1B6B68] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>توثيق قرار جديد</span>
            </button>
          )
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-[#F6F8F7] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">رقم / موضوع القرار</th>
                <th className="py-3 px-3 font-bold">الاجتماع</th>
                <th className="py-3 px-3 font-bold">المالك / الجهة المنفذة</th>
                <th className="py-3 px-3 font-bold">الموعد المستهدف</th>
                <th className="py-3 px-3 font-bold">الحالة</th>
                <th className="py-3 px-3 font-bold text-center">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {decisions.map((dec) => (
                <tr key={dec.id} className="hover:bg-[#F6F8F7]/60">
                  <td className="py-3.5 px-4 max-w-md">
                    <span className="text-[11px] font-bold text-[#1B6B68] block">{dec.id}</span>
                    <p className="font-bold text-[#0F3D3E] text-sm leading-6">{dec.title}</p>
                    {dec.summary && (
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-5">{dec.summary}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                    {dec.meetingNo}
                  </td>
                  <td className="py-3.5 px-3 text-slate-700">{dec.owner}</td>
                  <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDateAr(dec.targetDate)}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <StatusBadge status={dec.status} />
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    {role === 'dmo' && dec.status !== 'مكتمل' && (
                      <button
                        type="button"
                        onClick={() => onCompleteDecision(dec.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>إغلاق كمكتمل</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="توثيق قرار من لجنة حوكمة البيانات">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">نص / موضوع القرار</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الاجتماع</label>
              <input
                type="text"
                value={form.meetingNo}
                onChange={(e) => setForm({ ...form, meetingNo: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الجهة المنفذة</label>
              <input
                type="text"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الموعد المستهدف</label>
              <input
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">تفاصيل التنفيذ</label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68]"
            >
              حفظ القرار
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================
// حزمة الأدلة الشاملة (EvidenceView)
// ============================================================

function EvidenceView({ state, entityName }) {
  const ackRecords = state.policies.flatMap((p) =>
    (p.acknowledgments || []).map((a) => ({
      category: 'سجل تأكيد الاطلاع',
      ref: `${p.code} (v${p.version})`,
      title: p.title,
      department: a.department,
      actor: a.name,
      date: a.date,
      status: a.method,
    }))
  );

  const sharingRecords = state.sharingRequests.map((s) => ({
    category: 'تبادل بيانات داخلي',
    ref: s.id,
    title: s.title,
    department: `${s.ownerDept} ← ${s.requestingDept}`,
    actor: `تصنيف: ${s.classification}`,
    date: s.createdDate,
    status: `المرحلة ${s.stage} من 4`,
  }));

  const preLaunchRecords = state.preLaunchChecks.map((c) => ({
    category: 'فحص ما قبل الإطلاق',
    ref: c.id,
    title: c.projectName,
    department: c.department,
    actor: c.submittedBy,
    date: c.date,
    status: c.status,
  }));

  const exceptionRecords = state.exceptions.map((e) => ({
    category: 'استثناء مؤقت',
    ref: e.id,
    title: e.title,
    department: e.department,
    actor: e.approvedBy,
    date: e.expiryDate,
    status: e.status,
  }));

  const decisionRecords = state.decisions.map((d) => ({
    category: 'قرار لجنة الحوكمة',
    ref: d.id,
    title: d.title,
    department: d.owner,
    actor: d.meetingNo,
    date: d.date,
    status: d.status,
  }));

  const taskRecords = state.tasks.filter(t=>t.evidenceNote).map(t=>({category:'دليل مهمة',ref:t.id,title:t.title,department:t.department,actor:t.evidenceNote,date:t.dueDate,status:t.status}));
  const registerRecords = (state.governance?.evidence||[]).map(e=>({category:'سجل الأدلة',ref:e.id,title:e.title,department:e.department,actor:e.reviewer||e.fileName||e.url,date:e.date,status:e.status}));
  const allEvidence = [
    ...taskRecords, ...registerRecords,
    ...ackRecords,
    ...sharingRecords,
    ...preLaunchRecords,
    ...exceptionRecords,
    ...decisionRecords,
  ];

  const handleCSV = () => {
    downloadCSV(`dmo-evidence-pack-${todayISO()}.csv`, allEvidence, [
      { key: 'category', label: 'نوع الدليل' },
      { key: 'ref', label: 'الرمز المرجعي' },
      { key: 'title', label: 'العنوان' },
      { key: 'department', label: 'الإدارة' },
      { key: 'actor', label: 'المنفّذ / الملاحظة' },
      { key: 'date', label: 'التاريخ' },
      { key: 'status', label: 'الحالة' },
    ]);
  };

  const handleJSON = () => {
    downloadJSON(`dmo-evidence-pack-${todayISO()}.json`, {
      exportedAt: todayISO(),
      entityName: entityName || null,
      summary: {
        totalRecords: allEvidence.length,
        acknowledgments: ackRecords.length,
        sharingRequests: sharingRecords.length,
        preLaunchChecks: preLaunchRecords.length,
        exceptions: exceptionRecords.length,
        decisions: decisionRecords.length,
      },
      records: allEvidence,
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <SectionHeader
          title="حزمة الأدلة الشاملة (جاهزية التدقيق والمراجعة)"
          subtitle="تجميع تلقائي لكل عمل يومي داخل المنصة (سجلات تأكيد الاطلاع، الموافقات، الفحوصات، الاستثناءات، والقرارات)."
          actions={
            <>
              <button
                type="button"
                onClick={handleCSV}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-[#F6F8F7] flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>تصدير CSV</span>
              </button>
              <button
                type="button"
                onClick={handleJSON}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-[#F6F8F7] flex items-center gap-1.5"
              >
                <FileJson className="w-4 h-4 text-[#1B6B68]" />
                <span>تصدير JSON</span>
              </button>
              <button
                type="button"
                onClick={triggerPrint}
                className="px-4 py-2 rounded-xl bg-[#0F3D3E] text-white text-xs font-bold hover:bg-[#1B6B68] flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>تحميل / طباعة PDF</span>
              </button>
            </>
          }
        />
      </div>

      <PrintHeader
        entityName={entityName}
        title="حزمة الأدلة الشاملة لحوكمة البيانات الداخلية"
        meta={[
          { label: 'تاريخ الاستخراج', value: formatDateAr(todayISO()) },
          { label: 'إجمالي السجلات', value: String(allEvidence.length) },
        ]}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'تأكيدات الاطلاع', count: ackRecords.length },
          { label: 'طلبات التبادل الداخلي', count: sharingRecords.length },
          { label: 'فحوصات ما قبل الإطلاق', count: preLaunchRecords.length },
          { label: 'الاستثناءات المؤقتة', count: exceptionRecords.length },
          { label: 'قرارات اللجنة', count: decisionRecords.length },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-2xl p-4 text-center shadow-sm"
          >
            <p className="text-2xl font-bold text-[#0F3D3E]">{card.count}</p>
            <p className="text-xs text-slate-600 mt-1">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F3D3E]">
            <FolderArchive className="w-4 h-4" />
            <span>السجل الموحّد للأدلة ({allEvidence.length} بنداً)</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-[#F6F8F7] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-bold">النوع</th>
                <th className="py-2.5 px-3 font-bold">الرمز</th>
                <th className="py-2.5 px-3 font-bold">البيان / العنوان</th>
                <th className="py-2.5 px-3 font-bold">الإدارة</th>
                <th className="py-2.5 px-3 font-bold">التاريخ</th>
                <th className="py-2.5 px-3 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allEvidence.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#F6F8F7]/60">
                  <td className="py-2.5 px-3 font-semibold text-[#1B6B68] whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">{row.ref}</td>
                  <td className="py-2.5 px-3 text-slate-800">{row.title}</td>
                  <td className="py-2.5 px-3 text-slate-600">{row.department}</td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {formatDateAr(row.date)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0F3D3E] whitespace-nowrap">
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// الإعدادات الاختيارية (SettingsView)
// ============================================================

function SettingsView({ settings, onUpdateSettings, onResetData }) {
  const [entityName, setEntityName] = useState(settings.entityName || '');

  const handleSave = (e) => {
    e.preventDefault();
    onUpdateSettings({ entityName: entityName.trim() });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <SectionHeader
        title="الإعدادات (اختياري)"
        subtitle="إعدادات العرض وترويسة ملفات PDF المصدّرة وإدارة البيانات التجريبية المحلية."
      />

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F3D3E]">
          <Settings className="w-4 h-4" />
          <span>ترويسة ملفات PDF المطبوعة</span>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            اسم الجهة (اختياري — فارغ افتراضياً)
          </label>
          <input
            type="text"
            value={entityName}
            onChange={(e) => setEntityName(e.target.value)}
            placeholder="اتركه فارغاً أو أدخل اسم الجهة ليظهر في ترويسة ملفات PDF فقط"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B68]/40"
          />
          <p className="text-[11px] text-slate-500 mt-1.5 leading-5">
            لا يظهر أي اسم جهة افتراضي في الواجهة الرئيسية أو القوائم. إذا أدخلت اسماً هنا فسيظهر فقط أعلى صفحات الطباعة وملفات PDF.
          </p>
        </div>
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-[#0F3D3E] text-white text-sm font-bold hover:bg-[#1B6B68] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>حفظ الإعدادات</span>
        </button>
      </form>

      <div className="bg-white border border-rose-200 rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-rose-800">إعادة ضبط البيانات التجريبية</h3>
        <p className="text-xs text-slate-600 leading-6">
          تُحفظ جميع التعديلات محلياً في متصفحك عبر <code>localStorage</code>. إذا أردت مسح التغييرات والعودة للبيانات التجريبية الأولية، اضغط الزر أدناه.
        </p>
        <button
          type="button"
          onClick={onResetData}
          className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          <span>استعادة البيانات التجريبية الأولية</span>
        </button>
      </div>
    </div>
  );
}

// ============================================================
// المكوّن الرئيسي للمنصة (DMOPlatform)
// ============================================================

const STORAGE_KEY = 'dmo_internal_platform_v2';

function loadInitialState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.policies)) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      ...parsed,
      governance: {...governanceDefaults, ...(parsed.governance || {})},
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

const NAV_GROUPS = [
  {
    title: 'نظرة عامة',
    items: [
      { id: 'dashboard', label: 'لوحة القيادة المختصرة', icon: LayoutDashboard, roles: ['dmo', 'departments', 'leadership'] },
    ],
  },
  {
    title: 'المرحلة 1 — الأساس القوي',
    items: [
      { id: 'compliance', label: 'سجل الالتزام والامتثال', icon: ClipboardCheck, roles: ['dmo'] },
      { id: 'policies', label: 'السياسات وإطار الحوكمة', icon: BookOpen, roles: ['dmo', 'departments', 'leadership'] },
      { id: 'tasks', label: 'مهام الإدارات', icon: ClipboardCheck, roles: ['dmo', 'departments'] },
      { id: 'assets', label: 'دليل الأصول والملاك', icon: Database, roles: ['dmo', 'departments', 'leadership'] },
    ],
  },
  {
    title: 'المرحلة 2 — التشغيل اليومي',
    items: [
      { id: 'glossary', label: 'قاموس المصطلحات والمؤشرات', icon: BookMarked, roles: ['dmo', 'departments', 'leadership'] },
      { id: 'sharing', label: 'تبادل البيانات الداخلي', icon: ArrowLeftRight, roles: ['dmo', 'departments'] },
      { id: 'prelaunch', label: 'فحص ما قبل الإطلاق', icon: ShieldCheck, roles: ['dmo', 'departments'] },
    ],
  },
  {
    title: 'المرحلة 3 — النضج والقيادة',
    items: [
      { id: 'exceptions', label: 'سجل الاستثناءات المؤقتة', icon: AlertTriangle, roles: ['dmo', 'departments', 'leadership'] },
      { id: 'decisions', label: 'قرارات لجنة الحوكمة', icon: Gavel, roles: ['dmo', 'leadership'] },
      { id: 'evidence', label: 'سجل الأدلة وحزمة التقارير', icon: FolderArchive, roles: ['dmo', 'departments', 'leadership'] },
    ],
  },
  {
    title: 'النظام',
    items: [
      { id: 'settings', label: 'الإعدادات (اختياري)', icon: Settings, roles: ['dmo'] },
    ],
  },
];

export default function DMOPlatform() {
  const [state, setState] = useState(loadInitialState);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [role, setRole] = useState('dmo'); // dmo | departments | leadership
  const [activeDept, setActiveDept] = useState(DEPARTMENTS[0]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [state]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(window.__dmoToastTimer);
    window.__dmoToastTimer = window.setTimeout(() => {
      setToast({ message: '', type: 'success' });
    }, 3600);
  };

  const updateGovernance = (key, value) => setState(prev => ({...prev, governance: {...prev.governance,[key]:value}}));
  const navigate = (tab) => {
    if (NAV_GROUPS.flatMap(g=>g.items).some(i=>i.id===tab && i.roles.includes(role))) setActiveTab(tab);
    else showToast('هذه الصفحة غير متاحة لهذا الدور','info');
  };
  const gov = state.governance;
  // Policies handlers
  const handleSavePolicy = (doc) => {
    setState((prev) => {
      const exists = prev.policies.some((p) => p.id === doc.id);
      const nextPolicies = exists
        ? prev.policies.map((p) => (p.id === doc.id ? doc : p))
        : [doc, ...prev.policies];
      return { ...prev, policies: nextPolicies };
    });
    showToast(`تم حفظ الوثيقة «${doc.title}» (الإصدار ${doc.version}) بنجاح`);
  };

  const handleAcknowledge = (policyId, ackRecord) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) => {
        if (p.id !== policyId) return p;
        const already = (p.acknowledgments || []).some(
          (a) => a.department === ackRecord.department
        );
        if (already) return p;
        return {
          ...p,
          acknowledgments: [ackRecord, ...(p.acknowledgments || [])],
        };
      }),
    }));
    showToast(`تم تسجيل «${ackRecord.method}» بنجاح`);
  };

  const handleAskQuestion = (policyId, qObj) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) =>
        p.id === policyId ? { ...p, questions: [qObj, ...(p.questions || [])] } : p
      ),
    }));
    showToast('تم إرسال استفسارك لمكتب إدارة البيانات');
  };

  const handleAnswerQuestion = (policyId, qId, answerText) => {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) =>
        p.id === policyId
          ? {
              ...p,
              questions: (p.questions || []).map((q) =>
                q.id === qId ? { ...q, answer: answerText, status: 'توضيح معتمد' } : q
              ),
            }
          : p
      ),
    }));
    showToast('تم اعتماد الرد وإظهاره للجميع');
  };

  // Tasks handlers
  const handleAddTask = (task) => {
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    showToast('تم إسناد المهمة الجديدة بنجاح');
  };

  const handleUpdateTask = (taskId, patch) => {
    const t = state.tasks.find(x=>x.id===taskId);
    if ((patch.status==='بانتظار اعتماد المكتب' || patch.status==='مكتمل') && !(patch.evidenceNote||'').trim() && !(state.governance?.evidence||[]).some(e=>e.taskId===taskId && e.status==='مقبول')) { showToast('أضف دليل التنفيذ قبل الإرسال أو الاعتماد','info'); return; }
    if (patch.status==='مكتمل' && t?.status!=='بانتظار اعتماد المكتب') { showToast('يجب إرسال المهمة لاعتماد المكتب أولاً','info'); return; }

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
    showToast('تم تحديث حالة المهمة');
  };

  // Assets handlers
  const handleAddAsset = (asset) => {
    setState((prev) => ({ ...prev, assets: [asset, ...prev.assets] }));
    showToast('تم تسجيل أصل البيانات في الدليل');
  };

  const handleTransferCustody = (assetId, record) => {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === assetId
          ? {
              ...a,
              steward: record.toSteward,
              backupSteward: record.newBackup || a.backupSteward,
              lastReviewed: record.date,
              handoverHistory: [record, ...(a.handoverHistory || [])],
            }
          : a
      ),
    }));
    showToast(`تم توثيق نقل العهدة إلى ${record.toSteward}`);
  };

  // Glossary handlers
  const handleAddTerm = (termObj) => {
    setState((prev) => ({ ...prev, glossary: [termObj, ...prev.glossary] }));
    showToast('تمت إضافة المصطلح إلى القاموس الموحد');
  };

  // Sharing handlers
  const handleAddRequest = (req) => {
    setState((prev) => ({ ...prev, sharingRequests: [req, ...prev.sharingRequests] }));
    showToast(`تم تسجيل طلب التبادل برقم ${req.id}`);
  };

  const handleAdvanceStage = (reqId) => {
    setState((prev) => ({
      ...prev,
      sharingRequests: prev.sharingRequests.map((r) => {
        if (r.id !== reqId || r.stage >= 4) return r;
        const nextStage = r.stage + 1;
        return {
          ...r,
          stage: nextStage,
          notes:
            nextStage === 3
              ? 'تمت موافقة مالك البيانات؛ بانتظار تحقق مكتب إدارة البيانات.'
              : 'تم التحقق وتوثيق التسليم بنجاح ضمن سجل الأدلة.',
        };
      }),
    }));
    showToast('تم تحديث مرحلة طلب تبادل البيانات');
  };

  // Pre-launch handlers
  const handleAddCheck = (check) => {
    setState((prev) => ({ ...prev, preLaunchChecks: [check, ...prev.preLaunchChecks] }));
    showToast('تم تسجيل فحص ما قبل الإطلاق وحساب مستوى المخاطر');
  };

  const handleApproveCheck = (checkId) => {
    setState((prev) => ({
      ...prev,
      preLaunchChecks: prev.preLaunchChecks.map((c) =>
        c.id === checkId
          ? {
              ...c,
              status: 'معتمد للإطلاق',
              dmoComment: 'تمت المراجعة والموافقة من مكتب إدارة البيانات مع الالتزام بالضوابط المذكورة.',
            }
          : c
      ),
    }));
    showToast('تم اعتماد الإطلاق وتحديث السجل');
  };

  // Exceptions handlers
  const handleAddException = (exc) => {
    setState((prev) => ({ ...prev, exceptions: [exc, ...prev.exceptions] }));
    showToast('تم تسجيل الاستثناء المؤقت');
  };

  const handleCloseException = (excId) => {
    setState((prev) => ({
      ...prev,
      exceptions: prev.exceptions.map((e) =>
        e.id === excId ? { ...e, status: 'مُغلق' } : e
      ),
    }));
    showToast('تم إغلاق الاستثناء المؤقت وتوثيقه');
  };

  // Decisions handlers
  const handleAddDecision = (dec) => {
    setState((prev) => ({ ...prev, decisions: [dec, ...prev.decisions] }));
    showToast('تم توثيق قرار اللجنة');
  };

  const handleCompleteDecision = (decId) => {
    setState((prev) => ({
      ...prev,
      decisions: prev.decisions.map((d) =>
        d.id === decId ? { ...d, status: 'مكتمل' } : d
      ),
    }));
    showToast('تم تحديث حالة القرار إلى مكتمل');
  };

  // Settings handlers
  const handleUpdateSettings = (patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    showToast('تم حفظ الإعدادات بنجاح');
  };

  const handleResetData = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
    setActiveTab('dashboard');
    showToast('تمت استعادة البيانات التجريبية الأولية', 'info');
  };

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    const allowedIds = NAV_GROUPS.flatMap((g) => g.items)
      .filter((item) => item.roles.includes(nextRole))
      .map((item) => item.id);
    if (!allowedIds.includes(activeTab)) {
      setActiveTab('dashboard');
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-teal-200" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white leading-tight truncate">
              حوكمة وإدارة البيانات
            </p>
            <p className="text-[11px] text-teal-200/90 mt-0.5">مكتب إدارة البيانات</p>
          </div>
        </div>

        {/* Role Switcher */}
        <div className="mt-4 space-y-2">
          <label className="text-[11px] font-semibold text-teal-100 block">
            منظور العرض (تبديل الدور)
          </label>
          <select
            value={role}
            onChange={(e) => handleRoleChange(e.target.value)}
            className="w-full rounded-xl bg-white text-[#0F3D3E] text-xs font-bold px-3 py-2 focus:outline-none"
          >
            <option value="dmo">مكتب إدارة البيانات</option>
            <option value="departments">الإدارات التنفيذية</option>
            <option value="leadership">القيادة العليا</option>
          </select>
          {role === 'departments' && (
            <select
              value={activeDept}
              onChange={(e) => setActiveDept(e.target.value)}
              className="w-full rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold px-3 py-1.5 focus:outline-none"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d} className="text-[#0F3D3E]">
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => i.roles.includes(role));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-bold text-teal-200/75 tracking-wide">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all text-right ${
                        active
                          ? 'bg-white text-[#0F3D3E] shadow-sm'
                          : 'text-teal-50/90 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 text-[10px] text-teal-200/75 leading-5">
        البيانات محفوظة محلياً داخل المتصفح للتجربة والاختبار.
      </div>
    </div>
  );

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F6F8F7] text-[#172B2B] flex"
      style={{ fontFamily: '"IBM Plex Sans Arabic", sans-serif' }}
    >
      <style>{`
        .print-only { display: none; }
        @media print {
          @page { size: A4; margin: 14mm 12mm; }
          body { background: #ffffff !important; color: #000000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .print-break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 bg-gradient-to-b from-[#0F3D3E] to-[#134E4D] text-white sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 bg-gradient-to-b from-[#0F3D3E] to-[#134E4D] text-white h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="إغلاق القائمة"
          >
            <span className="sr-only">إغلاق</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Topbar */}
        <header className="lg:hidden bg-[#0F3D3E] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40 no-print">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-teal-200" />
            <span className="text-sm font-bold">حوكمة وإدارة البيانات</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-1.5 rounded-lg bg-white/10"
            aria-label="القائمة"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <div className="no-print mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900" role="note">نسخة تجريبية ببيانات افتراضية فقط — لا تُدخل بيانات فعلية أو حساسة. التعديلات تُحفظ في متصفحك فقط.</div>
          {activeTab === 'dashboard' && (
            <div className="space-y-5"><div className={role==='departments'?'':'grid lg:grid-cols-2 gap-5'}>
              <Announcements items={gov.announcements} role={role} activeDept={activeDept} onChange={v=>updateGovernance('announcements',v)} notify={showToast}/>
              {role!=='departments'&&<ComplianceSummary requirements={gov.requirements} evidence={gov.evidence} role={role} onNavigate={navigate}/>}
            </div><DashboardView
              state={state}
              departments={DEPARTMENTS}
              role={role}
              activeDept={activeDept}
              onNavigate={navigate}
            /></div>
          )}
          {activeTab === 'compliance' && role==='dmo' && <ComplianceView requirements={gov.requirements} evidence={gov.evidence} catalog={gov.catalog} policies={state.policies} tasks={state.tasks} departments={DEPARTMENTS} onChange={v=>updateGovernance('requirements',v)} notify={showToast} onCreateTask={handleAddTask}/>}
          {activeTab === 'policies' && (
            <DocumentLibrary docs={gov.catalog} role={role} activeDept={activeDept} onChange={v=>updateGovernance('catalog',v)} notify={showToast} legacy={<PoliciesView
              policies={state.policies}
              departments={DEPARTMENTS}
              entityName={state.settings.entityName}
              role={role}
              activeDept={activeDept}
              onSavePolicy={handleSavePolicy}
              onAcknowledge={handleAcknowledge}
              onAskQuestion={handleAskQuestion}
              onAnswerQuestion={handleAnswerQuestion}
              onNavigate={navigate}
              showToast={showToast}
            />}/>
          )}
          {activeTab === 'tasks' && (
            <TasksView
              tasks={state.tasks}
              departments={DEPARTMENTS}
              role={role}
              activeDept={activeDept}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
            />
          )}
          {activeTab === 'assets' && (
            <AssetsView
              assets={state.assets}
              departments={DEPARTMENTS}
              role={role}
              onAddAsset={handleAddAsset}
              onTransferCustody={handleTransferCustody}
            />
          )}
          {activeTab === 'glossary' && (
            <GlossaryView
              glossary={state.glossary}
              departments={DEPARTMENTS}
              role={role}
              onAddTerm={handleAddTerm}
            />
          )}
          {activeTab === 'sharing' && (
            <SharingView
              requests={state.sharingRequests}
              departments={DEPARTMENTS}
              assets={state.assets}
              role={role}
              activeDept={activeDept}
              onAddRequest={handleAddRequest}
              onAdvanceStage={handleAdvanceStage}
            />
          )}
          {activeTab === 'prelaunch' && (
            <PreLaunchView
              checks={state.preLaunchChecks}
              departments={DEPARTMENTS}
              role={role}
              activeDept={activeDept}
              onAddCheck={handleAddCheck}
              onApproveCheck={handleApproveCheck}
            />
          )}
          {activeTab === 'exceptions' && (
            <ExceptionsView
              exceptions={state.exceptions}
              departments={DEPARTMENTS}
              role={role}
              activeDept={activeDept}
              onAddException={handleAddException}
              onCloseException={handleCloseException}
            />
          )}
          {activeTab === 'decisions' && (
            <DecisionsView
              decisions={state.decisions}
              role={role}
              onAddDecision={handleAddDecision}
              onCompleteDecision={handleCompleteDecision}
            />
          )}
          {activeTab === 'evidence' && (
            <EvidenceRegister evidence={gov.evidence} requirements={gov.requirements} catalog={gov.catalog} policies={state.policies} tasks={state.tasks} departments={DEPARTMENTS} role={role} activeDept={activeDept} onChange={v=>updateGovernance('evidence',v)} notify={showToast} legacy={<EvidenceView state={state} entityName={state.settings.entityName} />}/>
          )}
          {activeTab === 'settings' && (
            <SettingsView
              settings={state.settings}
              onUpdateSettings={handleUpdateSettings}
              onResetData={handleResetData}
            />
          )}
        </main>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />
    </div>
  );
}