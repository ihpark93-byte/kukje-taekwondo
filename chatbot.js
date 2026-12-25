/* ============================================================
   국제태권도장 · 24시간 AI 상담 챗봇  chatbot.js
   ------------------------------------------------------------
   · 정적 GitHub Pages 환경에서 외부 API·키 없이 동작합니다.
   · 질문 의도(키워드) 매칭 + 빠른 질문 버튼 + 자유 질문 입력.
   · 홈페이지 관리자(localStorage)에 저장된 전화·운영시간·시간표·
     공지를 읽어 답변에 반영하고, 없으면 홈페이지 기본값을 씁니다.
   · 대화 내용은 브라우저 밖으로 전송되거나 저장되지 않습니다.
   ============================================================ */
(function () {
  'use strict';
  if (window.__kjcbLoaded) return;
  window.__kjcbLoaded = true;

  /* ---------------------------------------------------------
     1. 도장 기본 정보 (홈페이지에 확정된 값)
     --------------------------------------------------------- */
  var ACADEMY = {
    name: '국제태권도장',
    phone: '041-563-4068',            /* 대표전화 (4063 아님) */
    mobile: '010-9980-3267',
    hours: '월~토 13:00 ~ 21:00',
    closed: '일요일 정기 휴무',
    address: '충남 천안시 서북구 오성1길 12-13, 경희빌딩 4층',
    kakao: 'http://pf.kakao.com/_IxifmG',
    kakaoChat: 'http://pf.kakao.com/_IxifmG/chat',
    naver: 'https://map.naver.com/p/entry/place/1199387427',
    talk: 'https://talk.naver.com/ct/w4thyi',
    vr: 'https://cheonan-international-taekwondo-vr-tour.parkfamily.chatgpt.site',
    youtube: 'https://www.youtube.com/@kukje234',
    blog: 'https://blog.naver.com/kukjae234'
  };

  var DEFAULT_SCHEDULE = [
    { part: '유아부', day: '월·수', time: '15:00 ~ 15:50', note: '놀이 중심 기본기' },
    { part: '유아부', day: '화·목', time: '16:00 ~ 16:50', note: '인사·예절 중심' },
    { part: '초등부', day: '월·수', time: '17:00 ~ 18:00', note: '품새 집반' },
    { part: '초등부', day: '화·목', time: '17:00 ~ 18:00', note: '겨루기 집반' },
    { part: '초등부', day: '금', time: '17:00 ~ 18:00', note: '보강·승급 보충' },
    { part: '중고등·성인부', day: '월·수', time: '19:30 ~ 20:30', note: '품새·체력' },
    { part: '중고등·성인부', day: '화·목', time: '20:00 ~ 21:00', note: '호신술·스파링' },
    { part: '선수·시범단(카도스)', day: '월·화·목', time: '19:00 ~ 20:30', note: '시범 안무·대회 준비' },
    { part: '줄넘기·호신술 특화반', day: '금', time: '16:00 ~ 17:00', note: '줄넘기 급수' },
    { part: '줄넘기·호신술 특화반', day: '토', time: '11:00 ~ 12:00', note: '호신술 기본' }
  ];

  var DEFAULT_CHIPS = [
    '수업 시간·운영',
    '위치·오시는 길',
    '무료체험 신청',
    '수련비 안내',
    '부별 커리큘럼',
    '셔틀 운행',
    '상담 연결'
  ];

  /* ---------------------------------------------------------
     2. 홈페이지 관리자 데이터(localStorage) 읽기
        - 페이지가 관리자 설정을 바꾸면 챗봇 답변도 같이 바뀝니다.
        - 전화번호는 오타(4063)가 섞여 있어도 4068로 교정합니다.
     --------------------------------------------------------- */
  var STORE_KEY = 'kukje_data_v1';

  function readDB() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function cleanPhone(v, fallback) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return fallback;
    s = s.replace(/4063/g, '4068');
    if (!/^[0-9][0-9\-]{6,}$/.test(s)) return fallback;
    return s;
  }

  var S = {
    phone: ACADEMY.phone,
    mobile: ACADEMY.mobile,
    hours: ACADEMY.hours,
    closed: ACADEMY.closed,
    address: ACADEMY.address
  };

  function hydrate() {
    var db = readDB();
    var st = (db && db.settings) || {};
    S.phone = cleanPhone(st.phone, ACADEMY.phone);
    S.mobile = cleanPhone(st.mobile, ACADEMY.mobile);
    if (st.hours && String(st.hours).trim()) S.hours = String(st.hours).trim();
    if (st.address && String(st.address).trim()) S.address = String(st.address).trim();
  }

  function getSchedule() {
    var db = readDB();
    if (db && Array.isArray(db.schedule) && db.schedule.length) {
      return db.schedule.filter(function (r) { return r && r.part; });
    }
    return DEFAULT_SCHEDULE;
  }

  /* 화면에 실제로 올라온 공지(관리자 등록분 포함)를 먼저 읽고,
     없으면 저장된 데이터를 사용합니다. */
  function getNotices(n) {
    n = n || 2;
    var out = [];
    try {
      var nodes = (document.querySelectorAll ? document.querySelectorAll('#noticeList .notice-item') : []) || [];
      for (var i = 0; i < nodes.length && out.length < n; i++) {
        var h = nodes[i].querySelector ? nodes[i].querySelector('h3') : null;
        var d = nodes[i].querySelector ? nodes[i].querySelector('.notice-date') : null;
        var title = h && h.textContent ? h.textContent.trim() : '';
        if (title) out.push({ title: title, date: d && d.textContent ? d.textContent.trim() : '' });
      }
    } catch (e) { out = []; }
    if (out.length) return out;

    var db = readDB();
    if (!db || !Array.isArray(db.notices) || !db.notices.length) return [];
    return db.notices
      .filter(function (x) { return x && x.title; })
      .slice()
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })
      .slice(0, n);
  }

  /* ---------------------------------------------------------
     3. 유틸
     --------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* **굵게** 만 지원하는 최소 서식 */
  function fmt(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }
  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\s.,!?~^()[\]{}'"`·…\-_/\\:;]+/g, '');
  }
  function digits(s) { return String(s || '').replace(/[^0-9+]/g, ''); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function isOpenNow() {
    var d = new Date();
    if (d.getDay() === 0) return false;
    var h = d.getHours() + d.getMinutes() / 60;
    return h >= 13 && h < 21;
  }

  /* ---------------------------------------------------------
     4. 답변 조각 만들기
     --------------------------------------------------------- */
  function P(t) { return { t: 'p', x: t }; }
  function UL(items) { return { t: 'ul', x: items }; }
  function N(t) { return { t: 'n', x: t }; }

  var LINK_DEF = {
    tel: function () { return { label: '전화 상담 ' + S.phone, em: '📞', href: 'tel:' + digits(S.phone), kind: 'tel' }; },
    mobile: function () { return { label: '휴대폰 ' + S.mobile, em: '📱', href: 'tel:' + digits(S.mobile), kind: 'ghost' }; },
    kakao: function () { return { label: '카카오톡 1:1 상담', em: '💬', href: ACADEMY.kakaoChat, kind: 'kakao' }; },
    kakaoAdd: function () { return { label: '카카오톡 채널 친구추가', em: '➕', href: ACADEMY.kakao + '/friend', kind: 'ghost' }; },
    naver: function () { return { label: '네이버 예약·플레이스', em: 'N', href: ACADEMY.naver, kind: 'naver' }; },
    talk: function () { return { label: '네이버 톡톡 상담', em: 'N', href: ACADEMY.talk, kind: 'naver' }; },
    vr: function () { return { label: '360° VR 투어로 도장 미리보기', em: '🥽', href: ACADEMY.vr, kind: 'ghost' }; },
    yt: function () { return { label: '유튜브 @kukje234', em: '▶', href: ACADEMY.youtube, kind: 'ghost' }; },
    blog: function () { return { label: '네이버 블로그', em: 'N', href: ACADEMY.blog, kind: 'ghost' }; },
    apply: function () { return { label: '무료체험 신청 페이지로', em: '🎫', href: '#apply', kind: 'ghost' }; },
    schedule: function () { return { label: '수업 시간표 전체 보기', em: '🗓', href: '#programs', kind: 'ghost' }; },
    notices: function () { return { label: '공지사항 보기', em: '📣', href: '#notices', kind: 'ghost' }; }
  };

  function links() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) {
      var f = LINK_DEF[arguments[i]];
      if (f) out.push(f());
    }
    return out;
  }

  function payload(o) {
    return {
      blocks: o.blocks || [],
      links: o.links || [],
      chips: o.chips || DEFAULT_CHIPS
    };
  }

  /* '월·수 15:00~15:50, 화·목 16:00~16:50' 형태의 짧은 시간 안내 */
  function schedBrief(partKeys, max) {
    var rows = getSchedule().filter(function (r) {
      var p = String(r.part);
      return partKeys.some(function (k) { return p.indexOf(k) >= 0; });
    });
    var uniq = [];
    rows.forEach(function (r) {
      var s = r.day + ' ' + String(r.time).replace(/\s*~\s*/, '~');
      if (uniq.indexOf(s) < 0) uniq.push(s);
    });
    return uniq.slice(0, max || 3).join(', ');
  }

  function schedLines(partKeys, max) {
    var rows = getSchedule().filter(function (r) {
      if (!partKeys) return true;
      var p = String(r.part);
      return partKeys.some(function (k) { return p.indexOf(k) >= 0; });
    });
    return rows.slice(0, max || 6).map(function (r) {
      return r.part + ' · ' + r.day + ' ' + r.time + (r.note ? ' · ' + r.note : '');
    });
  }

  /* ---------------------------------------------------------
     5. 지능형 응답 엔진 (의도 사전)
        k: [키워드, 가중치]  — 공백을 지운 뒤 부분 일치로 점수를 냅니다.
     --------------------------------------------------------- */
  var KB = [
    /* ---------- 운영시간 ---------- */
    {
      id: 'hours',
      k: [['수업시간', 11], ['수업하는시간', 11], ['운영시간', 11], ['시간표', 8], ['몇시', 7],
        ['몇시부터', 8], ['몇시까지', 7], ['언제하', 6], ['언제부터', 5], ['휴무', 9], ['쉬는날', 9],
        ['일요일', 8], ['일욜', 8], ['토요일', 6], ['주말', 6], ['문여', 6], ['여나요', 4], ['영업', 8],
        ['수업해', 6], ['수업있', 6]],
      r: function () {
        return payload({
          blocks: [
            P('수업과 상담은 **' + S.hours + '**, **' + S.closed + '**입니다.'),
            UL(schedLines(null, 6)),
            N('시간표는 학기·인원에 따라 조정될 수 있어요. 아이에게 맞는 반과 시간은 상담에서 함께 골라드립니다.')
          ],
          links: links('tel', 'kakao', 'schedule'),
          chips: ['무료체험 신청', '부별 커리큘럼', '위치·오시는 길', '셔틀 운행']
        });
      }
    },

    /* ---------- 위치·주소 ---------- */
    {
      id: 'location',
      k: [['위치', 10], ['주소', 11], ['어디', 7], ['오시는길', 11], ['오는길', 10], ['찾아가', 8],
        ['찾아오', 8], ['지도', 7], ['네비', 8], ['오성초', 7], ['경희빌딩', 9], ['두정동', 5],
        ['근처', 4], ['건물', 4], ['몇층', 7], ['층', 3]],
      r: function () {
        return payload({
          blocks: [
            P('주소는 **' + S.address + '**입니다.'),
            P('**천안오성초 서문 바로 앞**, 경희빌딩 4층이에요. 하교길에 들르기 좋아요.'),
            UL(['건물 4층으로 올라오시면 됩니다.', '주차는 건물 주차장을 이용하시면 돼요.']),
            N('네이버 지도에서 출발지를 넣으면 자동차·대중교통 경로가 한 번에 나옵니다.')
          ],
          links: links('naver', 'tel', 'vr'),
          chips: ['주차', '무료체험 신청', '수업 시간·운영', '상담 연결']
        });
      }
    },

    /* ---------- 주차 ---------- */
    {
      id: 'parking',
      k: [['주차', 11], ['차가지고', 8], ['차로', 6], ['주차장', 11], ['차가', 4]],
      r: function () {
        return payload({
          blocks: [
            P('주차는 **경희빌딩 건물 주차장**을 이용하시면 됩니다.'),
            N('서문에서 도장까지는 엘리베이터로 4층이에요. 처음 오시면 5분 정도 여유를 두고 오시면 편합니다.')
          ],
          links: links('naver', 'tel'),
          chips: ['위치·오시는 길', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 대중교통 ---------- */
    {
      id: 'transit',
      k: [['지하철', 10], ['버스', 9], ['대중교통', 10], ['택시', 7], ['걸어서', 7], ['도보', 7]],
      r: function () {
        return payload({
          blocks: [
            P('대중교통으로 오실 때는 네이버 지도에 **국제태권도장**을 검색하시면 현재 위치에서 가장 빠른 경로가 바로 나옵니다.'),
            P('도착 후 **경희빌딩 4층**으로 올라오시면 되고, 건물은 **천안오성초 서문 바로 앞**에 있어요.')
          ],
          links: links('naver', 'tel'),
          chips: ['위치·오시는 길', '주차', '수업 시간·운영']
        });
      }
    },

    /* ---------- 무료체험 ---------- */
    {
      id: 'trial',
      k: [['무료체험', 12], ['체험', 9], ['예약', 8], ['신청', 7], ['다녀', 5], ['와보', 5],
        ['방문', 6], ['가입', 5], ['등록', 5], ['처음', 4], ['한번', 3]],
      r: function () {
        return payload({
          blocks: [
            P('무료체험은 **1회 0원**으로 진행합니다. 아래 방법 중 편한 것으로 신청해 주세요.'),
            UL([
              '네이버에서 원하는 날짜·시간으로 바로 예약',
              '카카오톡 1:1 상담으로 아이 나이·희망 시간 남기기',
              '전화 ' + S.phone
            ]),
            P('수업 **30분 전**에 오시면 도장 둘러보기와 상담까지 한 번에 진행돼요.')
          ],
          links: links('naver', 'kakao', 'tel'),
          chips: ['준비물', '셔틀 운행', '수련비 안내', '수업 시간·운영']
        });
      }
    },

    /* ---------- 수련비 ---------- */
    {
      id: 'fee',
      k: [['수련비', 12], ['학원비', 12], ['비용', 9], ['금액', 9], ['얼마', 8], ['가격', 9],
        ['월회비', 11], ['회비', 8], ['할인', 8], ['형제', 7], ['둘째', 6], ['등록비', 8],
        ['유니폼', 6], ['도복', 6], ['교재비', 7], ['돈', 4]],
      r: function () {
        return payload({
          blocks: [
            P('수련비는 **아이 학년과 부별(주 몇 회·시간)에 맞춰 1:1 상담 때 안내**드리고 있어요. 그래서 홈페이지에는 금액을 적어두지 않았습니다.'),
            P('아이 나이와 원하시는 요일·시간을 알려주시면, 그에 맞는 반과 비용을 정확하게 안내드립니다. 형제가 함께 다니는 경우도 상담에서 함께 확인해 드려요.'),
            N('무료체험은 1회 0원이니, 먼저 와서 보고 결정하셔도 됩니다.')
          ],
          links: links('tel', 'kakao', 'naver'),
          chips: ['무료체험 신청', '부별 커리큘럼', '상담 연결']
        });
      }
    },

    /* ---------- 부별 커리큘럼 ---------- */
    {
      id: 'curriculum',
      k: [['커리큘럼', 12], ['프로그램', 9], ['어떤수업', 10], ['무슨수업', 10], ['부별', 11],
        ['반', 3], ['수업내용', 10], ['가르', 5]],
      r: function () {
        return payload({
          blocks: [
            P('부별로 목표와 수업 내용이 다릅니다.'),
            UL([
              '**유아부(5~7세)** — 놀이처럼 인사·기본 발차기·줄넘기 기초',
              '**초등부(1~6학년)** — 품새 1~8장·겨루기·격파·호신술',
              '**중고등·성인부** — 체력·체형 관리, 호신술, 겨루기 스파링',
              '**선수·시범단(카도스)** — 시범 안무·대회 준비·국제문화교류',
              '**특화반** — 줄넘기 급수·호신술'
            ]),
            P('여기에 **영어 구령** 수업과 아이별 **성장 기록**으로 품새·줄넘기·태도 변화를 함께 확인합니다.')
          ],
          links: links('schedule', 'apply', 'tel'),
          chips: ['유아부', '초등부', '성인부', '시범단', '수업 시간·운영']
        });
      }
    },

    /* ---------- 유아부 ---------- */
    {
      id: 'part-toddler',
      k: [['유아부', 12], ['유아', 8], ['5세', 7], ['6세', 7], ['7세', 7], ['5살', 5], ['6살', 5], ['7살', 5],
        ['미취학', 8], ['유치원', 7], ['어린이집', 7], ['아기', 4]],
      r: function () {
        return payload({
          blocks: [
            P('유아부는 **5~7세** 친구들이 놀이처럼 태권도를 시작하는 반입니다.'),
            UL([
              '줄맞추기·인사부터 시작해 기본 발차기를 놀이와 함께',
              '줄넘기 기초, 균형·민첩성 놀이',
              '집중 시간이 짧아도 즐겁게 참여하도록 진행'
            ]),
            P('수업은 **' + (schedBrief(['유아']) || '오후 시간대') + '**에 진행해요.'),
            N('아이 성향과 낮잠·식사 시간을 고려해 가장 편한 시간을 상담에서 함께 골라드립니다.')
          ],
          links: links('apply', 'tel', 'kakao'),
          chips: ['무료체험 신청', '준비물', '첫 방문', '셔틀 운행']
        });
      }
    },

    /* ---------- 초등부 ---------- */
    {
      id: 'part-kids',
      k: [['초등부', 12], ['초등', 9], ['초1', 7], ['초2', 7], ['초3', 7], ['초4', 7], ['초5', 7], ['초6', 7],
        ['학년', 5], ['저학년', 8], ['고학년', 8], ['하교', 7]],
      r: function () {
        return payload({
          blocks: [
            P('초등부는 **1~6학년**, 품새·겨루기·격파를 단계별로 배우고 승급 심사로 성장을 확인하는 반입니다.'),
            UL([
              '품새 1~8장 / 겨루기 기본기 / 격파·호신술',
              '학교 체육에 도움이 되는 줄넘기도 함께 지도',
              '영어 구령과 성장 기록으로 수업 태도까지 확인'
            ]),
            P('**천안오성초 서문 바로 앞**이라 하교 후 바로 오기 좋아요.'),
            N('수업은 **' + (schedBrief(['초등']) || S.hours) + '**에 진행합니다.')
          ],
          links: links('apply', 'tel', 'schedule'),
          chips: ['셔틀 운행', '무료체험 신청', '수업 시간·운영']
        });
      }
    },

    /* ---------- 중고등·성인부 ---------- */
    {
      id: 'part-adult',
      k: [['중고등', 12], ['성인부', 12], ['성인', 9], ['중학', 9], ['고등', 9], ['직장', 9],
        ['어른', 8], ['엄마', 7], ['아빠', 7], ['다이어트', 8], ['학생', 5]],
      r: function () {
        return payload({
          blocks: [
            P('중고등·성인부는 학업과 업무로 굳은 몸을 풀고, 체력과 스트레스를 함께 잡는 수업입니다.'),
            UL([
              '체력·체형 관리 / 호신술 / 겨루기 스파링',
              '퇴근 후 저녁 시간대 수업으로 직장인도 꾸준히 다닐 수 있어요',
              '중·고등학생은 품새와 겨루기를 더 깊게 지도'
            ]),
            P('수업은 **' + (schedBrief(['중고등']) || '저녁 시간대') + '**에 진행합니다.')
          ],
          links: links('apply', 'tel', 'kakao'),
          chips: ['무료체험 신청', '수업 시간·운영', '상담 연결']
        });
      }
    },

    /* ---------- 시범단 ---------- */
    {
      id: 'part-demo',
      k: [['시범단', 13], ['카도스', 12], ['시범', 8], ['선수', 8], ['대회', 8], ['오디션', 9],
        ['격파대회', 9], ['국제문화교류', 9]],
      r: function () {
        return payload({
          blocks: [
            P('선수·시범단 **카도스**는 시범·격파·품새 대회를 준비하는 팀입니다.'),
            UL([
              '시범 안무와 발차기 정확도·표현력 집중 지도',
              '대회 준비와 국제문화교류 활동',
              '수업은 ' + (schedBrief(['시범'], 2) || '월·화·목 저녁')
            ]),
            N('시범단은 아이의 기본기와 의지를 보고 함께 적합도를 확인한 뒤 시작합니다.')
          ],
          links: links('tel', 'kakao', 'apply'),
          chips: ['초등부', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 줄넘기·호신술 ---------- */
    {
      id: 'special',
      k: [['줄넘기', 12], ['호신술', 11], ['체육평가', 9], ['급수', 7], ['학교체육', 9], ['체력평가', 8]],
      r: function () {
        return payload({
          blocks: [
            P('**줄넘기와 호신술**은 따로 지도하는 특화 수업이 있습니다.'),
            UL([
              '줄넘기: 급수별로 연습해 학교 체육 평가에 도움이 되도록',
              '호신술: 몸으로 익히는 기본 방어 동작',
              '수업은 ' + (schedBrief(['특화']) || '금·토')
            ]),
            N('줄넘기는 개인 기록을 재어 성장 기록에 함께 남깁니다.')
          ],
          links: links('schedule', 'apply', 'tel'),
          chips: ['부별 커리큘럼', '무료체험 신청', '수업 시간·운영']
        });
      }
    },

    /* ---------- 지도진·자격 ---------- */
    {
      id: 'teachers',
      k: [['사범', 9], ['관장', 9], ['지도자', 8], ['지도진', 10], ['자격', 9], ['5단', 9],
        ['국기원', 7], ['국제사범', 11], ['심판', 8], ['지도사', 8], ['누가가르', 9], ['실력', 6], ['경력', 6]],
      r: function () {
        return payload({
          blocks: [
            P('지도진은 **국기원 공인 5단·국제사범**이며, **호신술 지도자·품새 심판·줄넘기 지도사** 자격을 갖추고 지도합니다.'),
            UL([
              '품새·겨루기·격파·줄넘기·호신술을 아이 눈높이에 맞춰 지도',
              '영어 구령과 아이별 성장 기록으로 수업을 함께 확인',
              '매달 승급 심사로 성장을 점검'
            ]),
            N('지도 방식이나 반 편성이 궁금하시면 상담에서 자세히 안내드립니다.')
          ],
          links: links('tel', 'kakao', 'schedule'),
          chips: ['부별 커리큘럼', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 영어 구령·성장 기록 ---------- */
    {
      id: 'growth',
      k: [['영어', 11], ['구령', 10], ['성장기록', 12], ['성장카드', 12], ['기록', 7],
        ['리포트', 8], ['피드백', 8], ['태도', 6]],
      r: function () {
        return payload({
          blocks: [
            P('수업은 **영어 구령**을 함께 사용해 동작과 기본 영어 표현을 자연스럽게 익히고, 아이마다 **성장 기록**을 남깁니다.'),
            UL([
              '품새·줄넘기 기록과 수업 태도 변화를 함께 확인',
              '학부모님께 아이의 성장을 눈으로 보여드리는 방식',
              '영어 구령은 아이 수준에 맞춰 천천히 진행'
            ]),
            N('자세한 기록 방식은 상담에서 보여드립니다.')
          ],
          links: links('tel', 'kakao', 'apply'),
          chips: ['부별 커리큘럼', '지도진 자격', '상담 연결']
        });
      }
    },

    /* ---------- 셔틀 ---------- */
    {
      id: 'shuttle',
      k: [['셔틀', 13], ['버스', 8], ['데리', 8], ['데리러', 9], ['등하원', 10], ['등원', 8], ['하원', 8],
        ['태워', 8], ['픽업', 9], ['차량', 8]],
      r: function () {
        return payload({
          blocks: [
            P('**등하원 셔틀**을 운영합니다. 두정동을 중심으로 **백석동·성성동·성정동** 생활권에서의 탑승 가능 여부는 상담으로 안내해 드려요.'),
            UL([
              '노선과 시간은 아이 하교 시간에 맞춰 상담에서 안내',
              '정류장 위치와 탑승 가능 여부도 1:1 상담으로 확인',
              '수업 시간에 맞춰 도착하도록 운행'
            ]),
            N('셔틀은 인원과 거리에 따라 조정되니, 아이 학교와 집 위치를 알려주시면 정확히 안내드립니다.')
          ],
          links: links('tel', 'kakao', 'naver'),
          chips: ['무료체험 신청', '수업 시간·운영', '상담 연결']
        });
      }
    },

    /* ---------- 상담 연결 ---------- */
    {
      id: 'consult',
      k: [['상담', 9], ['전화', 9], ['카톡', 10], ['카카오', 9], ['연락', 8], ['문의', 8],
        ['톡톡', 9], ['문자', 7], ['예약문의', 9], ['사람', 5], ['직원', 5], ['원장', 5], ['통화', 8]],
      r: function () {
        return payload({
          blocks: [
            P('아래 방법 중 편한 것으로 연락 주세요.'),
            UL([
              '전화 **' + S.phone + '** — 운영시간(' + S.hours + ')에 바로 연결',
              '카카오톡 채널 1:1 채팅 — 운영시간 외에 남겨주시면 확인 후 답변',
              '네이버 예약·플레이스 — 원하는 날짜·시간으로 예약'
            ]),
            N('AI 상담은 24시간 열려 있으니, 급하지 않은 질문은 여기서 먼저 물어보셔도 됩니다.')
          ],
          links: links('tel', 'kakao', 'naver'),
          chips: ['무료체험 신청', '수업 시간·운영', '수련비 안내']
        });
      }
    },

    /* ---------- 심사·승급 ---------- */
    {
      id: 'exam',
      k: [['심사', 10], ['승급', 10], ['승품', 9], ['승단', 9], ['단심사', 11], ['품심사', 11],
        ['시험', 7], ['접수', 5], ['국기원심사', 11]],
      r: function () {
        var ns = getNotices(1);
        var blocks = [
          P('심사는 **국기원 승품·단 심사**와 **도장 자체 승급 심사**로 나뉩니다.'),
          UL([
            '국기원 심사 — 일정과 접수 기간이 정해져 있어 공지사항에 올립니다',
            '도장 승급 — 매달 진행하며 품새·기본기를 확인',
            '심사 전에는 모의 심사로 준비합니다'
          ])
        ];
        if (ns.length) blocks.push(P('최근 공지: **' + ns[0].title + '** (' + ns[0].date + ')'));
        blocks.push(N('다음 심사 일정과 접수 여부는 공지사항에서 확인하시거나 도장으로 문의해 주세요.'));
        return payload({
          blocks: blocks,
          links: links('notices', 'tel', 'kakao'),
          chips: ['공지사항 보기', '상담 연결', '수업 시간·운영']
        });
      }
    },

    /* ---------- 공지사항 ---------- */
    {
      id: 'notices',
      k: [['공지', 10], ['소식', 7], ['행사', 7], ['휴관', 8], ['휴원', 8], ['이벤트', 7]],
      r: function () {
        var ns = getNotices(3);
        var blocks = [P('홈페이지 공지사항에 도장 소식을 올리고 있습니다.')];
        if (ns.length) {
          blocks.push(UL(ns.map(function (n) { return '**' + n.title + '** (' + n.date + ')'; })));
        } else {
          blocks.push(P('지금은 새 공지가 없습니다.'));
        }
        blocks.push(N('심사·휴무·행사 안내는 카카오톡 채널로도 가장 먼저 보내드립니다.'));
        return payload({
          blocks: blocks,
          links: links('notices', 'kakao', 'tel'),
          chips: ['심사·승급', '수업 시간·운영', '상담 연결']
        });
      }
    },

    /* ---------- 준비물·첫 방문 ---------- */
    {
      id: 'firstvisit',
      k: [['준비물', 12], ['뭐가져', 11], ['뭘가져', 11], ['복장', 9], ['옷', 5], ['첫수업', 10],
        ['처음가', 8], ['서류', 6], ['입학', 7], ['신발', 6]],
      r: function () {
        return payload({
          blocks: [
            P('특별히 준비하실 것은 없어요.'),
            UL([
              '**편한 복장**(반바지·티셔츠)과 실내에서 신을 양말이면 충분합니다',
              '물은 챙겨 오시면 좋아요',
              '수업 30분 전에 오시면 도장 둘러보기와 상담을 함께 진행'
            ]),
            N('체험 수업 준비물은 도장에서 안내드리니, 빈손으로 오셔도 괜찮습니다.')
          ],
          links: links('apply', 'tel', 'naver'),
          chips: ['무료체험 신청', '위치·오시는 길', '수업 시간·운영']
        });
      }
    },

    /* ---------- 안전·시설 ---------- */
    {
      id: 'facility',
      k: [['안전', 9], ['매트', 9], ['시설', 9], ['장비', 7], ['다치', 7], ['정수기', 7],
        ['화장실', 7], ['락커', 7], ['넓', 5], ['깨끗', 6]],
      r: function () {
        return payload({
          blocks: [
            P('수련장은 **충격 흡수 매트와 안전 장비**를 갖추고, 수업 전 준비운동으로 몸을 먼저 풀고 시작합니다.'),
            UL([
              '아이들이 다치지 않도록 수업 전후 시설을 먼저 살핍니다',
              '수업 공간은 360° VR 투어로 미리 둘러보실 수 있어요'
            ])
          ],
          links: links('vr', 'tel', 'apply'),
          chips: ['360° VR 투어', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 영상·온라인 ---------- */
    {
      id: 'online',
      k: [['유튜브', 11], ['블로그', 10], ['영상', 8], ['사진', 7], ['vr', 9], ['투어', 9],
        ['홈페이지', 7], ['인스타', 8], ['구경', 6]],
      r: function () {
        return payload({
          blocks: [
            P('도장 분위기는 온라인에서 먼저 보실 수 있어요.'),
            UL([
              '**360° VR 투어** — 도장 안을 360도로 둘러보기',
              '**유튜브 @kukje234** — 수업 현장·시범·쇼츠 영상',
              '**네이버 블로그** — 도장 소식과 수업 이야기'
            ])
          ],
          links: links('vr', 'yt', 'blog'),
          chips: ['무료체험 신청', '위치·오시는 길', '상담 연결']
        });
      }
    },

    /* ---------- 24시간 ---------- */
    {
      id: 'always',
      k: [['24시간', 12], ['24시', 11], ['밤에', 8], ['새벽', 8], ['지금', 4], ['늦게', 6], ['주말에', 6]],
      r: function () {
        return payload({
          blocks: [
            P('여기 **AI 상담은 24시간** 열려 있어요. 밤이나 일요일에도 궁금한 점을 바로 물어보실 수 있습니다.'),
            P('사람과의 상담은 **' + S.hours + '**에 전화·카카오톡으로 가능하고, **' + S.closed + '**입니다.')
          ],
          links: links('kakao', 'tel', 'naver'),
          chips: ['수업 시간·운영', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 나이 ---------- */
    {
      id: 'age',
      k: [['몇살', 12], ['나이', 8], ['살부터', 11], ['4살', 7], ['세부터', 9], ['어린', 5]],
      r: function () {
        return payload({
          blocks: [
            P('태권도는 **유아부 기준 5~7세**부터 시작합니다.'),
            P('아이 나이와 발달 상황에 따라 맞는 반이 달라서, 몇 살인지 알려주시면 가장 잘 맞는 시간을 함께 찾아드릴게요.'),
            N('초등부는 1~6학년, 중고등·성인부는 나이 제한 없이 시작할 수 있습니다.')
          ],
          links: links('apply', 'tel', 'kakao'),
          chips: ['유아부', '무료체험 신청', '상담 연결']
        });
      }
    },

    /* ---------- 적응·성향 상담 ---------- */
    {
      id: 'shy',
      k: [['부끄', 10], ['낯가', 10], ['적응', 9], ['소심', 8], ['울', 6], ['떼', 6],
        ['집중', 7], ['산만', 8], ['활발', 6]],
      r: function () {
        return payload({
          blocks: [
            P('처음에는 누구나 낯설어요. 유아부·초등부는 **인사와 기본 동작부터** 시작하고, 아이가 적응하는 속도에 맞춰 진행합니다.'),
            UL([
              '수업 전 도장을 먼저 둘러보고 사범님과 인사하는 시간을 가져요',
              '첫 체험 때 아이 상태를 보고 반과 시간을 함께 정합니다',
              '집중 시간이 짧은 아이도 즐겁게 참여하도록 놀이 요소를 넣어 진행'
            ])
          ],
          links: links('apply', 'kakao', 'tel'),
          chips: ['무료체험 신청', '유아부', '준비물']
        });
      }
    },

    /* ---------- 띠·경험 (중립 상담 안내) ---------- */
    {
      id: 'belt',
      k: [['띠', 6], ['벨트', 9], ['유단자', 9], ['품띠', 9], ['단증', 8], ['색띠', 9]],
      r: function () {
        return payload({
          blocks: [
            P('아이의 나이와 지금까지 수련한 경험을 듣고, **가장 잘 맞는 반과 시작 지점을 1:1 상담에서 안내**드립니다.'),
            N('아이 나이와 수련 기간을 편하게 알려주시면 바로 확인해 드려요.')
          ],
          links: links('kakao', 'tel', 'naver'),
          chips: ['상담 연결', '무료체험 신청', '부별 커리큘럼']
        });
      }
    },

    /* ---------- 도장 소개 ---------- */
    {
      id: 'about',
      k: [['도장소개', 12], ['학원소개', 12], ['소개', 9], ['어떤도장', 12], ['어떤곳', 10],
        ['특징', 9], ['장점', 9], ['차별', 9], ['괜찮', 6], ['믿을', 6], ['처음다니', 9]],
      r: function () {
        return payload({
          blocks: [
            P('**' + ACADEMY.name + '**은 천안 두정동, **천안오성초 서문 바로 앞**에 있는 태권도장입니다.'),
            UL([
              '**국기원 공인 5단·국제사범**이 지도하고, 호신술 지도자·품새 심판·줄넘기 지도사 자격을 갖췄습니다',
              '유아부·초등부·중고등·성인부·시범단(카도스)까지 부별 커리큘럼',
              '영어 구령과 아이별 성장 기록으로 수업을 함께 확인',
              '등하원 셔틀과 360° VR 투어'
            ]),
            N('먼저 와서 보고 결정하실 수 있게 무료체험은 1회 0원입니다.')
          ],
          links: links('apply', 'vr', 'tel'),
          chips: ['부별 커리큘럼', '무료체험 신청', '위치·오시는 길', '상담 연결']
        });
      }
    },

    /* ---------- 인사 ---------- */
    {
      id: 'greeting',
      k: [['안녕', 10], ['하이', 6], ['헬로', 6], ['반가', 8], ['hello', 6], ['hi', 5]],
      r: function () { return greeting(); }
    },

    /* ---------- 감사 ---------- */
    {
      id: 'thanks',
      k: [['고마', 10], ['감사', 10], ['수고', 8], ['최고', 6], ['땡큐', 8], ['thanks', 7]],
      r: function () {
        return payload({
          blocks: [
            P('도움이 되었다니 다행이에요 🙂 더 궁금한 점은 언제든 물어보세요.'),
            P('아이와 함께 도장에 오시면 **직접 보고 상담**받으실 수 있습니다.')
          ],
          links: links('apply', 'tel', 'kakao'),
          chips: ['무료체험 신청', '위치·오시는 길', '수업 시간·운영']
        });
      }
    },

    /* ---------- 마무리 ---------- */
    {
      id: 'bye',
      k: [['잘있', 10], ['바이', 8], ['끝', 4], ['종료', 8], ['나중', 6], ['다음에', 6]],
      r: function () {
        return payload({
          blocks: [P('네, 감사합니다! 궁금한 점이 생기면 이 버튼으로 언제든 다시 물어보세요. 🥋')],
          links: links('tel', 'kakao', 'naver'),
          chips: DEFAULT_CHIPS
        });
      }
    }
  ];

  /* 키워드 공백 제거(사전 준비) */
  KB.forEach(function (it) {
    it.nk = it.k.map(function (p) { return [norm(p[0]), p[1]]; });
  });

  /* ---------------------------------------------------------
     6. 의도 매칭
     --------------------------------------------------------- */
  function greeting() {
    var open = isOpenNow();
    var head = open
      ? '지금은 상담 가능한 시간이에요. (' + S.hours + ')'
      : '지금은 운영시간이 아니지만, AI 상담은 24시간 답해드려요. (' + S.hours + ' / ' + S.closed + ')';
    return payload({
      blocks: [
        P('안녕하세요! **' + ACADEMY.name + ' 24시간 AI 상담**입니다. 🥋'),
        P(head + ' 궁금한 점을 편하게 물어보세요.'),
        UL([
          '**수업 시간·위치** — 오시는 길, 주차, 시간표',
          '**무료체험** — 1회 0원, 예약 방법',
          '**부별 수업** — 유아부·초등부·성인부·시범단·줄넘기·호신술',
          '**상담 연결** — 전화·카카오톡·네이버 예약'
        ])
      ],
      links: links('tel', 'kakao', 'naver'),
      chips: DEFAULT_CHIPS
    });
  }

  function fallback() {
    return payload({
      blocks: [
        P('질문을 정확히 알아듣지 못했어요. 아래에서 골라주시거나, **아이 나이와 궁금한 점**을 한 줄로 적어주세요.'),
        P('상담 선생님께 직접 물어보시려면 전화 **' + S.phone + '** 또는 카카오톡 1:1 채팅을 이용하시면 됩니다.')
      ],
      links: links('tel', 'kakao', 'naver'),
      chips: DEFAULT_CHIPS
    });
  }

  function answer(q) {
    var nq = norm(q);
    if (!nq) return fallback();

    var best = null;
    for (var i = 0; i < KB.length; i++) {
      var it = KB[i], score = 0, hitLen = 0, hits = 0;
      for (var j = 0; j < it.nk.length; j++) {
        var kw = it.nk[j][0], w = it.nk[j][1];
        if (kw && nq.indexOf(kw) >= 0) {
          score += w;
          hits++;
          if (kw.length > hitLen) hitLen = kw.length;
        }
      }
      if (!score) continue;
      var cand = { it: it, s: score + hitLen * 0.4 + (hits > 1 ? 1 : 0) };
      if (!best || cand.s > best.s) best = cand;
    }

    if (!best || best.s < 5) {
      /* 아주 짧은 맞장구 */
      if (/^(네|예|응|어|아니|아뇨|몰라|뭐|음)$/.test(nq)) {
        return payload({
          blocks: [P('네, 편하게 물어보세요. 아래 빠른 질문을 눌러도 바로 안내드려요.')],
          links: links('tel', 'kakao'),
          chips: DEFAULT_CHIPS
        });
      }
      return fallback();
    }
    return best.it.r(q, nq);
  }

  /* ---------------------------------------------------------
     7. 화면 구성
     --------------------------------------------------------- */
  var root, panel, logEl, chipsEl, formEl, inputEl, sendEl, launcherEl, closeEl;
  var busy = false;

  function build() {
    root = document.createElement('div');
    root.className = 'kjcb';
    root.setAttribute('data-open', '0');
    root.innerHTML =
      '<div class="kjcb-panel" id="kjcbPanel" role="dialog" aria-labelledby="kjcbTitle" aria-modal="false" aria-hidden="true">' +
        '<div class="kjcb-head">' +
          '<span class="kjcb-avatar"><img src="assets/logo.jpg" alt="" width="40" height="40" /></span>' +
          '<span class="kjcb-head-txt">' +
            '<strong id="kjcbTitle">국제태권도장 AI 상담</strong>' +
            '<small><i class="kjcb-live"></i> 24시간 상담 · 바로 답변</small>' +
          '</span>' +
          '<button type="button" class="kjcb-head-btn" id="kjcbClose" aria-label="상담창 닫기">✕</button>' +
        '</div>' +
        '<div class="kjcb-log" id="kjcbLog" role="log" aria-live="polite" aria-relevant="additions"></div>' +
        '<div class="kjcb-chips" id="kjcbChips"></div>' +
        '<div class="kjcb-quick">' +
          '<a class="kjcb-q-tel kjcb-qk" href="tel:' + digits(S.phone) + '">📞 전화</a>' +
          '<a class="kjcb-q-kakao" href="' + ACADEMY.kakaoChat + '" target="_blank" rel="noopener">💬 카톡</a>' +
          '<a class="kjcb-q-naver" href="' + ACADEMY.naver + '" target="_blank" rel="noopener">📍 네이버</a>' +
        '</div>' +
        '<form class="kjcb-form" id="kjcbForm" autocomplete="off">' +
          '<input id="kjcbInput" type="text" maxlength="200" placeholder="궁금한 걸 편하게 물어보세요" aria-label="질문 입력" enterkeyhint="send" />' +
          '<button type="submit" class="kjcb-send" id="kjcbSend" aria-label="보내기">↑</button>' +
        '</form>' +
        '<p class="kjcb-foot">대화 내용은 저장되거나 외부로 전송되지 않아요</p>' +
      '</div>' +
      '<button type="button" class="kjcb-launcher" id="kjcbLauncher" aria-expanded="false" aria-controls="kjcbPanel">' +
        '<span class="kjcb-ico" aria-hidden="true">🥋</span>' +
        '<span class="kjcb-label">24시간 AI 상담</span>' +
        '<span class="kjcb-ping" aria-hidden="true"></span>' +
      '</button>';

    document.body.appendChild(root);

    panel = document.getElementById('kjcbPanel');
    logEl = document.getElementById('kjcbLog');
    chipsEl = document.getElementById('kjcbChips');
    formEl = document.getElementById('kjcbForm');
    inputEl = document.getElementById('kjcbInput');
    sendEl = document.getElementById('kjcbSend');
    launcherEl = document.getElementById('kjcbLauncher');
    closeEl = document.getElementById('kjcbClose');
  }

  function scrollLog() {
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setChips(list) {
    chipsEl.innerHTML = '';
    (list && list.length ? list : DEFAULT_CHIPS).forEach(function (text) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', function () { handle(text); });
      chipsEl.appendChild(b);
    });
    chipsEl.scrollLeft = 0;
  }

  function addUser(text) {
    var d = document.createElement('div');
    d.className = 'kjcb-msg kjcb-msg-user';
    d.textContent = text;
    logEl.appendChild(d);
    scrollLog();
  }

  function addBot(res) {
    var d = document.createElement('div');
    d.className = 'kjcb-msg kjcb-msg-bot';

    res.blocks.forEach(function (b) {
      if (b.t === 'ul') {
        var ul = document.createElement('ul');
        b.x.forEach(function (li) {
          var el = document.createElement('li');
          el.innerHTML = fmt(li);
          ul.appendChild(el);
        });
        d.appendChild(ul);
      } else if (b.t === 'n') {
        var n = document.createElement('p');
        n.className = 'kjcb-note';
        n.innerHTML = fmt(b.x);
        d.appendChild(n);
      } else {
        var p = document.createElement('p');
        p.innerHTML = fmt(b.x);
        d.appendChild(p);
      }
    });

    if (res.links && res.links.length) {
      var wrap = document.createElement('div');
      wrap.className = 'kjcb-links';
      res.links.forEach(function (l) {
        var a = document.createElement('a');
        a.className = 'kjcb-k-' + l.kind;
        a.href = l.href;
        if (l.href.charAt(0) === '#') {
          a.addEventListener('click', function (ev) {
            ev.preventDefault();
            close();
            var target = document.querySelector(l.href);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        } else if (l.href.indexOf('tel:') !== 0) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        var em = document.createElement('span');
        em.className = 'kjcb-lk-em';
        em.textContent = l.em || '›';
        a.appendChild(em);
        a.appendChild(document.createTextNode(l.label));
        wrap.appendChild(a);
      });
      d.appendChild(wrap);
    }

    logEl.appendChild(d);
    if (res.chips) setChips(res.chips);
    scrollLog();
  }

  function showTyping() {
    var t = document.createElement('div');
    t.className = 'kjcb-typing';
    t.id = 'kjcbTyping';
    t.innerHTML = '<i></i><i></i><i></i>';
    logEl.appendChild(t);
    scrollLog();
    return t;
  }

  /* 질문이 여러 개 들어와도 순서대로 차례로 답합니다. */
  var queue = [];

  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    var res = answer(queue.shift());
    var t = showTyping();
    var plain = res.blocks.map(function (b) { return Array.isArray(b.x) ? b.x.join(' ') : b.x; }).join(' ');
    var wait = Math.min(340 + plain.length * 6, 900);
    setTimeout(function () {
      if (t && t.parentNode) t.parentNode.removeChild(t);
      busy = false;
      addBot(res);
      pump();
    }, wait);
  }

  function handle(text) {
    var t = String(text || '').trim();
    if (!t) return;
    if (inputEl) inputEl.value = '';
    addUser(t);
    queue.push(t);
    pump();
  }

  function open() {
    if (root.getAttribute('data-open') === '1') return;
    root.setAttribute('data-open', '1');
    panel.setAttribute('aria-hidden', 'false');
    launcherEl.setAttribute('aria-expanded', 'true');
    if (window.innerWidth <= 600) document.body.classList.add('kjcb-locked');
    if (!logEl.childElementCount) {
      var g = greeting();
      addUserOpen(g);
    }
    setTimeout(function () {
      scrollLog();
      if (window.innerWidth > 600) { try { inputEl.focus({ preventScroll: true }); } catch (e) { inputEl.focus(); } }
    }, 260);
  }

  function addUserOpen(greetingPayload) {
    /* 첫 인사는 타이핑 표시 없이 바로 */
    addBot(greetingPayload);
  }

  function close() {
    if (root.getAttribute('data-open') !== '1') return;
    root.setAttribute('data-open', '0');
    panel.setAttribute('aria-hidden', 'true');
    launcherEl.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('kjcb-locked');
    try { launcherEl.focus({ preventScroll: true }); } catch (e) { launcherEl.focus(); }
  }

  function toggle() {
    if (root.getAttribute('data-open') === '1') close(); else open();
  }

  /* 관리자 화면에서는 챗봇을 숨깁니다. */
  function syncAdmin() {
    var admin = document.getElementById('adminApp');
    var hidden = !admin || admin.classList.contains('hidden');
    root.classList.toggle('kjcb-hide', !hidden);
    if (!hidden) close();
  }

  function bind() {
    launcherEl.addEventListener('click', toggle);
    closeEl.addEventListener('click', close);

    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      handle(inputEl.value);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.getAttribute('data-open') === '1') close();
    });

    var admin = document.getElementById('adminApp');
    if (admin && window.MutationObserver) {
      new MutationObserver(syncAdmin).observe(admin, { attributes: true, attributeFilter: ['class'] });
    }
    syncAdmin();
  }

  /* ---------------------------------------------------------
     8. 시작
     --------------------------------------------------------- */
  function init() {
    hydrate();
    build();
    setChips(DEFAULT_CHIPS);
    bind();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* 검증용(브라우저 콘솔·자동 테스트에서만 사용) */
  window.__kjcbDebug = {
    answer: function (q) { return answer(q); },
    chips: DEFAULT_CHIPS,
    settings: function () { return S; },
    schedule: getSchedule
  };
})();
