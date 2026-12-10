// 화면 언어 5종. 한국어 원문을 위에, 선택한 언어를 아래에 병기한다.
// 선택한 언어는 집계로 보내지 않고 기기에도 저장하지 않으며 주소 변수 ?lang= 로만 유지한다.
export const LANGS = { en: 'English', zh: '中文(简体)', ja: '日本語', vi: 'Tiếng Việt', th: 'ไทย' };

export function detectLang() {
  const p = new URLSearchParams(location.search).get('lang');
  if (p && LANGS[p]) return p;
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const k = l.toLowerCase().slice(0, 2);
    if (LANGS[k]) return k;
  }
  return 'en';
}
export let lang = detectLang();
export function setLang(l) {
  lang = l;
  const u = new URL(location.href);
  u.searchParams.set('lang', l);
  history.replaceState(history.state, '', u);
  document.documentElement.dataset.lang = l;
  applyI18n();
  window.dispatchEvent(new Event('langchange'));
  // 내부 이동 링크(처음으로·삭제 요청)는 화면 언어와 함께 유입 경로(src)·조건 고정(c)을 넘긴다.
  // 이것이 없으면 처음으로를 누른 뒤의 새 회차가 `direct`·무작위 배정으로 바뀐다.
  const cur = new URLSearchParams(location.search);
  document.querySelectorAll('a[data-keep-lang]').forEach((a) => {
    const h = new URL(a.getAttribute('href'), location.origin);
    h.searchParams.set('lang', l);
    for (const k of ['src', 'c']) { if (cur.get(k)) h.searchParams.set(k, cur.get(k)); else h.searchParams.delete(k); }
    a.href = h.pathname + h.search;
  });
}

export const CONTACT = {
  ko: '한국외국어대학교 「비즈니스시스템분석및설계」 수강생(학번 202300487) · malmorydev@gmail.com',
  tr: 'Student, Business System Analysis and Design course, Hankuk University of Foreign Studies (ID 202300487) · malmorydev@gmail.com',
};

const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function t(key, vars) {
  const e = STR[key];
  if (!e) return { ko: key, tr: '' };
  return { ko: fill(e.ko, vars), tr: fill(e[lang] ?? e.en, vars) };
}
// 한국어 + 번역 두 줄 HTML
export function bi(key, vars) {
  const { ko, tr } = t(key, vars);
  return `<span class="ko">${esc(ko)}</span><span class="tr" lang="${lang}">${esc(tr)}</span>`;
}
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = bi(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh).tr; });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { const x = t(el.dataset.i18nAria); el.setAttribute('aria-label', `${x.ko} · ${x.tr}`); });
}
export function mountLangSelect(sel) {
  sel.replaceChildren(...Object.entries(LANGS).map(([k, name]) => { const o = document.createElement('option'); o.value = k; o.textContent = name; return o; }));
  sel.value = lang;
  sel.addEventListener('change', () => setLang(sel.value));
  setLang(lang);
}

const STR = {
  'app.name': { ko: '따라 말하기', en: 'Speak Along', zh: '跟读练习', ja: 'まねして話そう', vi: 'Nói theo', th: 'พูดตาม' },
  'lang.label': { ko: '화면 언어', en: 'Language', zh: '界面语言', ja: '表示言語', vi: 'Ngôn ngữ', th: 'ภาษา' },
  'step.1': { ko: '동의', en: 'Consent', zh: '同意', ja: '同意', vi: 'Đồng ý', th: 'ยินยอม' },
  'step.2': { ko: '질문', en: 'Questions', zh: '问题', ja: '質問', vi: 'Câu hỏi', th: 'คำถาม' },
  'step.3': { ko: '문장', en: 'Sentence', zh: '句子', ja: '文', vi: 'Câu', th: 'ประโยค' },
  'step.4': { ko: '말하기', en: 'Speak', zh: '跟读', ja: '話す', vi: 'Nói', th: 'พูด' },
  'step.5': { ko: '결과', en: 'Results', zh: '结果', ja: '結果', vi: 'Kết quả', th: 'ผลลัพธ์' },

  'hero.title': { ko: '한국어 문장을 듣고 따라 말해 보세요', en: 'Listen to a Korean sentence and say it back', zh: '听一句韩语，然后跟着说', ja: '韓国語の文を聞いて、まねして話してみましょう', vi: 'Nghe một câu tiếng Hàn rồi nói theo', th: 'ฟังประโยคภาษาเกาหลีแล้วพูดตาม' },
  'hero.sub': { ko: '기준 발화와 비교한 결과를 바로 보여 드립니다.', en: 'You will see how your speech compares with a reference recording.', zh: '系统会立即显示与标准发音比较的结果。', ja: '基準の発音と比べた結果をすぐにお見せします。', vi: 'Bạn sẽ thấy ngay kết quả so sánh với bản phát âm mẫu.', th: 'ระบบจะแสดงผลการเปรียบเทียบกับเสียงต้นแบบทันที' },
  'notice.h': { ko: '시작 전 안내', en: 'Before you start', zh: '开始前须知', ja: 'はじめる前に', vi: 'Trước khi bắt đầu', th: 'ก่อนเริ่มใช้งาน' },
  'notice.translated': { ko: '번역본이며 한국어 원문이 우선합니다.', en: 'This is a translation; the Korean original prevails.', zh: '此为译文，以韩文原文为准。', ja: 'これは翻訳版であり、韓国語の原文が優先します。', vi: 'Đây là bản dịch; bản gốc tiếng Hàn được ưu tiên.', th: 'นี่คือฉบับแปล หากมีข้อขัดแย้งให้ถือตามต้นฉบับภาษาเกาหลี' },
  'notice.more': { ko: '나머지 안내 펼치기', en: 'Show the rest', zh: '展开其余说明', ja: '残りの案内を表示', vi: 'Xem phần còn lại', th: 'ดูส่วนที่เหลือ' },
  n1: { ko: '녹음한 음성은 판정에만 사용하며 저장하지 않습니다. 응답 직후 폐기하고 파일이나 기록으로 남기지 않으며 학습이나 다른 목적으로 재사용하지 않습니다.', en: 'Your recording is used only to produce the result and is not stored. It is discarded right after the response, never kept as a file or log, and never reused for training or any other purpose.', zh: '录音仅用于生成结果，不会被保存。返回结果后立即删除，不以文件或记录形式保留，也不会用于训练或其他任何目的。', ja: '録音した音声は判定にのみ使用し、保存しません。応答の直後に破棄し、ファイルや記録として残さず、学習やその他の目的に再利用しません。', vi: 'Bản ghi âm chỉ được dùng để tạo kết quả và không được lưu lại. Bản ghi bị xóa ngay sau khi phản hồi, không lưu dưới dạng tệp hay nhật ký, và không được dùng lại để huấn luyện hay bất kỳ mục đích nào khác.', th: 'เสียงที่บันทึกจะใช้เพื่อประมวลผลผลลัพธ์เท่านั้นและจะไม่ถูกจัดเก็บ ระบบจะลบทันทีหลังตอบกลับ ไม่เก็บเป็นไฟล์หรือบันทึก และไม่นำไปใช้ฝึกระบบหรือเพื่อวัตถุประสงค์อื่นใด' },
  n2: { ko: '만 14세 이상만 이용할 수 있습니다.', en: 'Only people aged 14 or older may use this service.', zh: '仅限年满14周岁者使用。', ja: '満14歳以上の方のみご利用いただけます。', vi: 'Chỉ người từ đủ 14 tuổi trở lên mới được sử dụng.', th: 'ใช้งานได้เฉพาะผู้ที่มีอายุ 14 ปีบริบูรณ์ขึ้นไป' },
  n3: { ko: '동의한 뒤에 유입 경로를 포함한 익명 항목 21가지가 전송되며 전송 본문에 식별 정보를 포함하지 않습니다. 수집 날짜는 일 단위로만 기록하고 시각은 남기지 않습니다. 다만 배포와 저장을 맡은 외부 서비스가 접속 기록(접속 주소·단말 정보)을 자체 보관할 수 있으며 그 범위는 본 시스템이 정하지 않습니다.', en: 'After you agree, 21 anonymous items, including how you arrived here, are sent. They contain no identifying information. The collection date is recorded by day only, with no time of day. However, the external services that host and store this service may keep their own access logs (IP address, device information), and their scope is not set by this system.', zh: '同意后，将发送包括访问来源在内的21项匿名信息，其中不包含任何可识别个人身份的信息。收集日期仅按日记录，不记录具体时间。但负责部署和存储的外部服务可能自行保存访问记录（IP地址、设备信息），其范围不由本系统决定。', ja: '同意後、流入経路を含む匿名の21項目が送信されます。送信内容に個人を識別できる情報は含まれません。収集日は日単位でのみ記録し、時刻は残しません。ただし、配信と保存を担う外部サービスがアクセス記録（IPアドレス・端末情報）を独自に保管する場合があり、その範囲は本システムでは定めていません。', vi: 'Sau khi bạn đồng ý, 21 mục ẩn danh, bao gồm nguồn truy cập, sẽ được gửi đi và không chứa thông tin nhận dạng. Ngày thu thập chỉ được ghi theo ngày, không ghi giờ. Tuy nhiên, các dịch vụ bên ngoài phụ trách triển khai và lưu trữ có thể tự lưu nhật ký truy cập (địa chỉ IP, thông tin thiết bị), và phạm vi đó không do hệ thống này quyết định.', th: 'หลังจากคุณยินยอม ระบบจะส่งข้อมูลนิรนาม 21 รายการ รวมถึงช่องทางที่คุณเข้ามา โดยไม่มีข้อมูลที่ระบุตัวตน วันที่เก็บข้อมูลจะบันทึกเป็นรายวันเท่านั้น โดยไม่บันทึกเวลา อย่างไรก็ตาม บริการภายนอกที่ดูแลการเผยแพร่และการจัดเก็บอาจเก็บบันทึกการเข้าใช้ (ที่อยู่ IP ข้อมูลอุปกรณ์) ไว้เอง และขอบเขตดังกล่าวไม่ได้กำหนดโดยระบบนี้' },
  n4: { ko: "수집 목적은 기능 개선과 수업 과제의 측정입니다. 이메일은 수집 개시일(2026-12-07)로부터 90일 또는 출시 안내 발송 후 30일 중 먼저 오는 날까지 보관하고 그날 명단 전체를 삭제합니다. 그 안에 출시 안내가 없으면 발송 없이 삭제합니다. 삭제를 요청하면 확인 메일을 보내기 위한 인증 계정이 같은 이메일로 생기며 명단과 함께 삭제됩니다.", en: "Data is collected to improve the feature and for measurement in a university course project. Emails are kept until 90 days after collection began (2026-12-07) or 30 days after the launch notice is sent, whichever comes first, and the whole list is deleted on that day. If no launch notice is sent by then, the list is deleted without sending one. If you request deletion, an authentication account is created with the same email to send the confirmation email, and it is deleted together with the list.", zh: "收集目的为改进功能及课程作业的测量。电子邮箱保存至收集开始之日（2026-12-07）起90天或发送上线通知后30天（以先到者为准），届时删除全部名单。如在此期间未发送上线通知，则不发送通知直接删除。申请删除时，为发送确认邮件会以同一邮箱生成认证账户，该账户将与名单一并删除。", ja: "収集の目的は機能改善と授業課題の測定です。メールアドレスは収集開始日（2026-12-07）から90日、またはリリース案内の送信から30日のいずれか早い日まで保管し、その日に名簿全体を削除します。その期間内にリリース案内がない場合は、送信せずに削除します。削除を依頼すると、確認メールを送るための認証アカウントが同じメールアドレスで作成され、名簿とともに削除されます。", vi: "Mục đích thu thập là cải thiện tính năng và đo lường cho bài tập môn học. Email được lưu đến mốc nào đến trước: 90 ngày kể từ ngày bắt đầu thu thập (2026-12-07) hoặc 30 ngày sau khi gửi thông báo ra mắt; vào ngày đó toàn bộ danh sách sẽ bị xóa. Nếu trong thời gian này không có thông báo ra mắt, danh sách sẽ bị xóa mà không gửi thông báo. Khi bạn yêu cầu xóa, một tài khoản xác thực sẽ được tạo bằng cùng email để gửi email xác nhận và sẽ bị xóa cùng với danh sách.", th: "วัตถุประสงค์ของการเก็บข้อมูลคือการปรับปรุงฟีเจอร์และการวัดผลสำหรับงานในรายวิชา อีเมลจะถูกเก็บไว้จนถึง 90 วันนับจากวันที่เริ่มเก็บ (2026-12-07) หรือ 30 วันหลังส่งประกาศเปิดตัว แล้วแต่ว่าวันใดถึงก่อน และในวันนั้นจะลบรายชื่อทั้งหมด หากไม่มีการส่งประกาศเปิดตัวภายในช่วงเวลานี้ จะลบโดยไม่ส่งประกาศ เมื่อคุณขอลบข้อมูล ระบบจะสร้างบัญชียืนยันตัวตนด้วยอีเมลเดียวกันเพื่อส่งอีเมลยืนยัน และบัญชีนั้นจะถูกลบพร้อมกับรายชื่อ" },
  n5: { ko: '삭제 요청은 언제든 가능하며 확인 링크 클릭으로 처리됩니다. 다만 익명 집계에는 이메일과 잇는 항목이 없어 등록 여부 기록은 되돌리지 않습니다. 삭제 확인 메일을 보낸 기록(받는 주소)은 발송 계정의 보낸편지함에 남으며 명단 일괄 삭제일에 함께 지웁니다.', en: "You can request deletion at any time; it is completed when you click the confirmation link. However, the anonymous statistics contain no field that links to your email, so the 'signed up' record there is not reversed. A record of the confirmation email (the recipient address) remains in the sending account's Sent folder and is deleted on the day the whole list is deleted.", zh: '可随时申请删除，点击确认链接后即完成处理。但匿名统计中没有与邮箱相关联的字段，因此其中的“是否登记”记录不会撤回。 确认邮件的发送记录（收件地址）会保留在发件账户的已发送邮件中，并于名单统一删除之日一并删除。', ja: '削除の依頼はいつでも可能で、確認リンクをクリックすると処理されます。ただし、匿名集計にはメールアドレスと結び付く項目がないため、登録有無の記録は元に戻しません。 確認メールの送信記録（宛先アドレス）は送信アカウントの送信済みフォルダに残り、名簿の一括削除日に合わせて削除します。', vi: 'Bạn có thể yêu cầu xóa bất cứ lúc nào; yêu cầu được xử lý khi bạn nhấn vào liên kết xác nhận. Tuy nhiên, thống kê ẩn danh không có mục nào liên kết với email của bạn, nên trạng thái “đã đăng ký” trong đó sẽ không được hoàn tác. Bản ghi đã gửi email xác nhận (địa chỉ người nhận) vẫn nằm trong thư mục Đã gửi của tài khoản gửi và sẽ bị xóa vào ngày xóa toàn bộ danh sách.', th: 'คุณขอลบข้อมูลได้ทุกเมื่อ โดยจะดำเนินการเมื่อคลิกลิงก์ยืนยัน อย่างไรก็ตาม สถิตินิรนามไม่มีรายการที่เชื่อมโยงกับอีเมลของคุณ บันทึกสถานะ “ลงทะเบียนแล้ว” ในสถิตินั้นจึงไม่ถูกย้อนกลับ บันทึกการส่งอีเมลยืนยัน (ที่อยู่ผู้รับ) จะยังอยู่ในโฟลเดอร์จดหมายที่ส่งของบัญชีผู้ส่ง และจะถูกลบในวันที่ลบรายชื่อทั้งหมด' },
  n6: { ko: '결과의 형태가 무작위로 배정되어 사람마다 다를 수 있습니다.', en: 'The form of the result is assigned at random and may differ from person to person.', zh: '结果的呈现形式为随机分配，因人而异。', ja: '結果の表示形式は無作為に割り当てられ、人によって異なる場合があります。', vi: 'Hình thức hiển thị kết quả được phân ngẫu nhiên và có thể khác nhau giữa mọi người.', th: 'รูปแบบของผลลัพธ์ถูกสุ่มกำหนด จึงอาจแตกต่างกันในแต่ละคน' },
  n7: { ko: '본 단계는 시험 단계이며 산출 결과를 교정의 근거로 삼지 마십시오.', en: 'This is a trial stage. Do not use the results as a basis for correcting your pronunciation.', zh: '本阶段为测试阶段，请勿将结果作为纠正发音的依据。', ja: '本段階は試験段階です。結果を発音矯正の根拠にしないでください。', vi: 'Đây là giai đoạn thử nghiệm. Vui lòng không dùng kết quả làm căn cứ để sửa phát âm.', th: 'ขณะนี้เป็นช่วงทดลอง โปรดอย่าใช้ผลลัพธ์เป็นเกณฑ์ในการแก้ไขการออกเสียง' },
  n8: { ko: '저장·배포·메일 발송에 외부 서비스를 씁니다. Vercel(배포·음성 판정 처리), Supabase(익명 집계와 등록자 명단 저장, 삭제 확인 링크 발급), Google Gmail(삭제 확인 메일 발송). 저장 위치는 Supabase가 인도(뭄바이), 음성 판정 처리는 Vercel 한국(서울) 지역이며, Gmail은 Google이 운영하는 국외 서버에서 처리됩니다.', en: 'External services are used for storage, hosting and email: Vercel (hosting and processing of the result), Supabase (storing anonymous records and the sign-up list, and issuing deletion-confirmation links) and Google Gmail (sending deletion-confirmation emails). Supabase stores data in India (Mumbai), Vercel processes the result in its Korea (Seoul) region, and Gmail is handled on servers operated by Google outside Korea.', zh: '存储、部署及邮件发送使用外部服务：Vercel（部署、语音判定处理）、Supabase（存储匿名统计与登记名单、生成删除确认链接）、Google Gmail（发送删除确认邮件）。 Supabase的存储位置为印度（孟买），Vercel在韩国（首尔）区域处理语音判定，Gmail在Google运营的境外服务器上处理。', ja: '保存・配信・メール送信に外部サービスを利用します。Vercel（配信・音声判定の処理）、Supabase（匿名集計と登録者名簿の保存、削除確認リンクの発行）、Google Gmail（削除確認メールの送信）。 保存先はSupabaseがインド（ムンバイ）、音声判定の処理はVercelの韓国（ソウル）リージョンで、GmailはGoogleが運営する国外のサーバーで処理されます。', vi: 'Chúng tôi dùng dịch vụ bên ngoài để lưu trữ, triển khai và gửi email: Vercel (triển khai, xử lý đánh giá giọng nói), Supabase (lưu thống kê ẩn danh và danh sách đăng ký, tạo liên kết xác nhận xóa), Google Gmail (gửi email xác nhận xóa). Supabase lưu dữ liệu tại Ấn Độ (Mumbai), Vercel xử lý kết quả tại khu vực Hàn Quốc (Seoul), còn Gmail được xử lý trên máy chủ ở nước ngoài do Google vận hành.', th: 'ใช้บริการภายนอกสำหรับการจัดเก็บ การเผยแพร่ และการส่งอีเมล ได้แก่ Vercel (การเผยแพร่และการประมวลผลเสียง) Supabase (จัดเก็บสถิตินิรนามและรายชื่อผู้ลงทะเบียน สร้างลิงก์ยืนยันการลบ) และ Google Gmail (ส่งอีเมลยืนยันการลบ) Supabase จัดเก็บข้อมูลที่ประเทศอินเดีย (มุมไบ) Vercel ประมวลผลผลลัพธ์ในภูมิภาคเกาหลี (โซล) และ Gmail ประมวลผลบนเซิร์ฟเวอร์ต่างประเทศที่ Google ดำเนินการ' },
  n9: { ko: "다시 온 사실의 표시, 아직 전송하지 못한 익명 항목(최대 7일), 7일을 넘겨 전송하지 못하고 버린 건수를 이 브라우저에 남기며, 브라우저 기록을 지우면 사라집니다.", en: "A marker noting a return visit, any anonymous items not yet sent (kept for up to 7 days), and the number of items discarded because they could not be sent within 7 days are stored in this browser. They disappear when you clear your browser data.", zh: "此浏览器中会保留再次访问的标记、尚未发送的匿名信息（最多7天），以及超过7天仍未发送而被丢弃的条数，清除浏览器数据后即消失。", ja: "再訪問を示す目印、まだ送信できていない匿名の項目（最大7日間）、7日を過ぎても送信できずに破棄した件数をこのブラウザに残します。ブラウザのデータを消去すると消えます。", vi: "Dấu ghi nhận lần quay lại, các mục ẩn danh chưa gửi được (tối đa 7 ngày) và số mục đã bị bỏ vì không gửi được sau 7 ngày được lưu trong trình duyệt này; chúng sẽ mất khi bạn xóa dữ liệu trình duyệt.", th: "ระบบจะเก็บเครื่องหมายการกลับมาเยี่ยมชม ข้อมูลนิรนามที่ยังส่งไม่สำเร็จ (สูงสุด 7 วัน) และจำนวนรายการที่ถูกทิ้งเพราะส่งไม่สำเร็จเกิน 7 วัน ไว้ในเบราว์เซอร์นี้ และจะหายไปเมื่อคุณล้างข้อมูลเบราว์เซอร์" },
  n10: { ko: '수집 주체와 연락처', en: 'Data controller and contact', zh: '收集主体及联系方式', ja: '収集主体と連絡先', vi: 'Đơn vị thu thập và liên hệ', th: 'ผู้เก็บข้อมูลและช่องทางติดต่อ' },
  'consent.btn': { ko: '위 내용에 동의하고 시작', en: 'Agree and start', zh: '同意并开始', ja: '同意してはじめる', vi: 'Đồng ý và bắt đầu', th: 'ยินยอมและเริ่ม' },
  'age.h': { ko: '나이를 확인해 주세요', en: 'Please confirm your age', zh: '请确认您的年龄', ja: '年齢を確認してください', vi: 'Vui lòng xác nhận độ tuổi', th: 'โปรดยืนยันอายุของคุณ' },
  'age.ok': { ko: '만 14세 이상입니다', en: 'I am 14 or older', zh: '我已年满14周岁', ja: '14歳以上です', vi: 'Tôi từ 14 tuổi trở lên', th: 'ฉันอายุ 14 ปีขึ้นไป' },
  'age.under': { ko: '만 14세 미만입니다', en: 'I am under 14', zh: '我未满14周岁', ja: '14歳未満です', vi: 'Tôi dưới 14 tuổi', th: 'ฉันอายุต่ำกว่า 14 ปี' },
  'agestop.h': { ko: '이용할 수 없습니다', en: 'Not available', zh: '无法使用', ja: 'ご利用いただけません', vi: 'Không thể sử dụng', th: 'ไม่สามารถใช้งานได้' },
  'agestop.p': { ko: '이 체험은 만 14세 이상만 이용할 수 있습니다.', en: 'This trial is only available to people aged 14 or older.', zh: '本体验仅限年满14周岁者使用。', ja: 'この体験は14歳以上の方のみご利用いただけます。', vi: 'Trải nghiệm này chỉ dành cho người từ 14 tuổi trở lên.', th: 'การทดลองนี้ใช้ได้เฉพาะผู้ที่มีอายุ 14 ปีขึ้นไป' },
  'erase.link': { ko: '등록 정보 삭제 요청', en: 'Request deletion of my sign-up', zh: '申请删除登记信息', ja: '登録情報の削除依頼', vi: 'Yêu cầu xóa thông tin đăng ký', th: 'ขอลบข้อมูลการลงทะเบียน' },

  'scr.h': { ko: '두 가지만 여쭐게요', en: 'Just two quick questions', zh: '只问两个问题', ja: '2つだけ質問させてください', vi: 'Chỉ hai câu hỏi ngắn', th: 'ขอถามสั้น ๆ สองข้อ' },
  'scr.hint': { ko: '답하지 않고 넘어가도 체험할 수 있습니다.', en: 'You can skip these and still try it.', zh: '不回答也可以继续体验。', ja: '答えずに進んでも体験できます。', vi: 'Bạn có thể bỏ qua mà vẫn trải nghiệm được.', th: 'ข้ามได้โดยยังใช้งานได้ตามปกติ' },
  'q1': { ko: '한국어를 배우기 시작한 계기는 무엇인가요?', en: 'What made you start learning Korean?', zh: '您开始学习韩语的契机是什么？', ja: '韓国語を学び始めたきっかけは何ですか？', vi: 'Điều gì khiến bạn bắt đầu học tiếng Hàn?', th: 'อะไรทำให้คุณเริ่มเรียนภาษาเกาหลี' },
  'q1.kcontent': { ko: '한국 드라마·음악·웹툰 등 콘텐츠', en: 'Korean dramas, music, webtoons, etc.', zh: '韩剧、音乐、网漫等内容', ja: '韓国ドラマ・音楽・ウェブトゥーンなど', vi: 'Phim, nhạc, webtoon Hàn Quốc…', th: 'ซีรีส์ เพลง เว็บตูนเกาหลี ฯลฯ' },
  'q1.travel': { ko: '여행', en: 'Travel', zh: '旅行', ja: '旅行', vi: 'Du lịch', th: 'ท่องเที่ยว' },
  'q1.work_study': { ko: '일 또는 학업', en: 'Work or study', zh: '工作或学业', ja: '仕事または学業', vi: 'Công việc hoặc học tập', th: 'งานหรือการเรียน' },
  'q1.people': { ko: '가족·친구·연인', en: 'Family, friends or a partner', zh: '家人、朋友或恋人', ja: '家族・友人・恋人', vi: 'Gia đình, bạn bè hoặc người yêu', th: 'ครอบครัว เพื่อน หรือคนรัก' },
  'q1.other': { ko: '기타', en: 'Other', zh: '其他', ja: 'その他', vi: 'Khác', th: 'อื่น ๆ' },
  'q2': { ko: '최근 8주 안에 한국어 정규 과정이나 개인 교습을 들었나요?', en: 'In the last 8 weeks, have you taken a formal Korean course or private lessons?', zh: '最近8周内，您是否参加过正式的韩语课程或个人辅导？', ja: '最近8週間以内に、韓国語の正規課程や個人レッスンを受けましたか？', vi: 'Trong 8 tuần gần đây, bạn có học khóa tiếng Hàn chính quy hoặc học kèm riêng không?', th: 'ใน 8 สัปดาห์ที่ผ่านมา คุณได้เรียนหลักสูตรภาษาเกาหลีอย่างเป็นทางการหรือเรียนพิเศษหรือไม่' },
  'q2.yes': { ko: '네', en: 'Yes', zh: '是', ja: 'はい', vi: 'Có', th: 'ใช่' },
  'q2.no': { ko: '아니요', en: 'No', zh: '否', ja: 'いいえ', vi: 'Không', th: 'ไม่ใช่' },
  'btn.skip': { ko: '건너뛰기', en: 'Skip', zh: '跳过', ja: 'スキップ', vi: 'Bỏ qua', th: 'ข้าม' },
  'btn.next': { ko: '다음', en: 'Next', zh: '下一步', ja: '次へ', vi: 'Tiếp', th: 'ถัดไป' },

  'pick.h': { ko: '따라 말할 문장을 고르세요', en: 'Choose a sentence to say', zh: '请选择要跟读的句子', ja: '話す文を選んでください', vi: 'Chọn câu để nói theo', th: 'เลือกประโยคที่จะพูดตาม' },
  'pick.sub': { ko: '이야기 속 대사 3개를 준비했습니다.', en: 'Three lines from a story are ready.', zh: '准备了故事中的3句台词。', ja: '物語のセリフを3つ用意しました。', vi: 'Có sẵn 3 câu thoại trong câu chuyện.', th: 'เตรียมบทพูดจากเรื่องราวไว้ 3 ประโยค' },

  'try.back': { ko: '문장 목록', en: 'Sentences', zh: '句子列表', ja: '文の一覧', vi: 'Danh sách câu', th: 'รายการประโยค' },
  'try.listen': { ko: '기준 발화 듣기', en: 'Listen', zh: '听标准发音', ja: 'お手本を聞く', vi: 'Nghe mẫu', th: 'ฟังเสียงต้นแบบ' },
  'try.tap': { ko: '눌러서 녹음', en: 'Tap to record', zh: '点击录音', ja: 'タップして録音', vi: 'Nhấn để ghi âm', th: 'แตะเพื่ออัดเสียง' },
  'try.stop': { ko: '눌러서 멈추기', en: 'Tap to stop', zh: '点击停止', ja: 'タップして停止', vi: 'Nhấn để dừng', th: 'แตะเพื่อหยุด' },
  'try.recording': { ko: '녹음 중… 문장을 따라 말한 뒤 멈추세요.', en: 'Recording… say the sentence, then stop.', zh: '录音中……说完句子后请停止。', ja: '録音中…文を話したら停止してください。', vi: 'Đang ghi âm… nói xong câu rồi dừng lại.', th: 'กำลังอัดเสียง… พูดประโยคแล้วกดหยุด' },
  'try.processing': { ko: '결과를 만드는 중…', en: 'Working on your result…', zh: '正在生成结果……', ja: '結果を作成中…', vi: 'Đang tạo kết quả…', th: 'กำลังประมวลผล…' },
  'try.play_failed': { ko: '기준 발화를 재생하지 못했습니다. 녹음은 계속할 수 있습니다.', en: 'The reference audio could not be played. You can still record.', zh: '无法播放标准发音。仍可继续录音。', ja: 'お手本を再生できませんでした。録音は続けられます。', vi: 'Không phát được bản mẫu. Bạn vẫn có thể ghi âm.', th: 'ไม่สามารถเล่นเสียงต้นแบบได้ แต่ยังอัดเสียงต่อได้' },
  'try.play_blocked': { ko: '브라우저가 소리 재생을 막았습니다.', en: 'Your browser blocked audio playback.', zh: '浏览器阻止了音频播放。', ja: 'ブラウザが音声の再生をブロックしました。', vi: 'Trình duyệt đã chặn phát âm thanh.', th: 'เบราว์เซอร์บล็อกการเล่นเสียง' },
  'try.unsupported': { ko: "이 브라우저에서는 녹음할 수 없습니다. 듣기는 계속할 수 있습니다. 메신저·SNS 앱 안에서 연 화면이라면 메뉴의 「다른 브라우저로 열기」를 누르거나, 아래 버튼으로 주소를 복사해 Chrome·Safari에 붙여 넣으세요.", en: "Recording is not supported in this browser. You can still listen. If you opened this page inside a messenger or social media app, choose 'Open in browser' from its menu, or copy the address with the button below and paste it into Chrome or Safari.", zh: "此浏览器不支持录音。仍可收听。如果您是在聊天软件或社交媒体应用内打开的本页面，请在菜单中选择“在浏览器中打开”，或用下方按钮复制网址后粘贴到 Chrome 或 Safari 中。", ja: "このブラウザでは録音できません。聞くことはできます。メッセンジャーやSNSのアプリ内で開いた場合は、メニューの「ブラウザで開く」を選ぶか、下のボタンでアドレスをコピーして Chrome や Safari に貼り付けてください。", vi: "Trình duyệt này không hỗ trợ ghi âm. Bạn vẫn có thể nghe. Nếu bạn mở trang này trong ứng dụng nhắn tin hoặc mạng xã hội, hãy chọn “Mở bằng trình duyệt” trong menu, hoặc sao chép địa chỉ bằng nút bên dưới rồi dán vào Chrome hay Safari.", th: "เบราว์เซอร์นี้ไม่รองรับการอัดเสียง แต่ยังฟังได้ หากคุณเปิดหน้านี้ในแอปแชตหรือโซเชียลมีเดีย ให้เลือก “เปิดในเบราว์เซอร์” จากเมนู หรือคัดลอกที่อยู่ด้วยปุ่มด้านล่างแล้ววางใน Chrome หรือ Safari" },
  'try.copy_url': { ko: "주소 복사", en: "Copy address", zh: "复制网址", ja: "アドレスをコピー", vi: "Sao chép địa chỉ", th: "คัดลอกที่อยู่" },
  'try.copied': { ko: "주소를 복사했습니다.", en: "Address copied.", zh: "网址已复制。", ja: "アドレスをコピーしました。", vi: "Đã sao chép địa chỉ.", th: "คัดลอกที่อยู่แล้ว" },
  'try.denied': { ko: '마이크 권한이 거부되었습니다. 브라우저 설정에서 허용한 뒤 다시 누르세요.', en: 'Microphone access was denied. Allow it in your browser settings and try again.', zh: '麦克风权限被拒绝。请在浏览器设置中允许后重试。', ja: 'マイクの許可が拒否されました。ブラウザの設定で許可してから、もう一度押してください。', vi: 'Quyền micro bị từ chối. Hãy cho phép trong cài đặt trình duyệt rồi thử lại.', th: 'ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน โปรดอนุญาตในการตั้งค่าเบราว์เซอร์แล้วลองอีกครั้ง' },
  'try.busy': { ko: '다른 앱이 마이크를 쓰고 있습니다.', en: 'Another app is using the microphone.', zh: '其他应用正在使用麦克风。', ja: '別のアプリがマイクを使用しています。', vi: 'Một ứng dụng khác đang dùng micro.', th: 'มีแอปอื่นกำลังใช้ไมโครโฟน' },
  'try.ref_missing': { ko: '이 문장은 아직 준비 중입니다.', en: 'This sentence is not ready yet.', zh: '此句子尚在准备中。', ja: 'この文はまだ準備中です。', vi: 'Câu này vẫn đang được chuẩn bị.', th: 'ประโยคนี้ยังไม่พร้อมใช้งาน' },
  'try.error': { ko: '처리하지 못했습니다. 다시 녹음해 주세요.', en: 'Something went wrong. Please record again.', zh: '处理失败，请重新录音。', ja: '処理できませんでした。もう一度録音してください。', vi: 'Đã xảy ra lỗi. Vui lòng ghi âm lại.', th: 'เกิดข้อผิดพลาด โปรดอัดเสียงอีกครั้ง' },
  'try.aborted': { ko: '처리가 너무 오래 걸려 중단했습니다. 다시 녹음해 주세요.', en: 'Processing took too long and was stopped. Please record again.', zh: '处理时间过长已中止，请重新录音。', ja: '処理に時間がかかりすぎたため中断しました。もう一度録音してください。', vi: 'Xử lý quá lâu nên đã dừng. Vui lòng ghi âm lại.', th: 'การประมวลผลใช้เวลานานเกินไปจึงหยุดไว้ โปรดอัดเสียงอีกครั้ง' },
  'rej.too_short': { ko: '녹음이 너무 짧습니다. 다시 녹음해 주세요.', en: 'The recording was too short. Please record again.', zh: '录音太短，请重新录音。', ja: '録音が短すぎます。もう一度録音してください。', vi: 'Bản ghi quá ngắn. Vui lòng ghi âm lại.', th: 'เสียงที่อัดสั้นเกินไป โปรดอัดใหม่' },
  'rej.too_quiet': { ko: '소리가 너무 작습니다. 다시 녹음해 주세요.', en: 'The sound was too quiet. Please record again.', zh: '声音太小，请重新录音。', ja: '音が小さすぎます。もう一度録音してください。', vi: 'Âm thanh quá nhỏ. Vui lòng ghi âm lại.', th: 'เสียงเบาเกินไป โปรดอัดใหม่' },
  'rej.too_noisy': { ko: '주변 소음이 큽니다. 다시 녹음해 주세요.', en: 'There was too much background noise. Please record again.', zh: '周围噪音太大，请重新录音。', ja: '周りの雑音が大きすぎます。もう一度録音してください。', vi: 'Tiếng ồn xung quanh quá lớn. Vui lòng ghi âm lại.', th: 'เสียงรบกวนรอบข้างดังเกินไป โปรดอัดใหม่' },
  'rej.syllable_mismatch': { ko: '제시한 문장과 길이가 많이 다릅니다. 다시 녹음해 주세요.', en: "The recording doesn't match the length of the sentence. Please record again.", zh: '录音与句子长度差异较大，请重新录音。', ja: '文の長さと大きく異なります。もう一度録音してください。', vi: 'Bản ghi khác nhiều so với độ dài của câu. Vui lòng ghi âm lại.', th: 'ความยาวของเสียงต่างจากประโยคมาก โปรดอัดใหม่' },
  'res.point': { ko: '{n}번째 음절 「{s}」({r})이 기준 발화와 가장 크게 달랐습니다.', en: 'Syllable {n}, “{s}” ({r}), differed most from the reference.', zh: '第{n}个音节「{s}」({r})与标准发音差异最大。', ja: '{n}番目の音節「{s}」({r})がお手本と最も大きく異なりました。', vi: 'Âm tiết thứ {n} “{s}” ({r}) khác với bản mẫu nhiều nhất.', th: 'พยางค์ที่ {n} “{s}” ({r}) ต่างจากเสียงต้นแบบมากที่สุด' },
  'res.none': { ko: "기준 발화와 비교해 크게 어긋난 곳이 없습니다.", en: "Nothing differed much from the reference.", zh: "与标准发音相比，没有明显偏差的地方。", ja: "お手本と比べて、大きくずれたところはありません。", vi: "So với bản mẫu, không có chỗ nào lệch nhiều.", th: "เมื่อเทียบกับเสียงต้นแบบ ไม่มีจุดที่ต่างกันมาก" },
  'res.none_short': { ko: "크게 어긋난 곳 없음", en: "No major difference", zh: "无明显偏差", ja: "大きなずれなし", vi: "Không lệch nhiều", th: "ไม่มีจุดที่ต่างมาก" },
  'res.dispute': { ko: "이 결과가 맞지 않는 것 같다", en: "This result doesn't seem right", zh: "这个结果好像不对", ja: "この結果は合っていない気がする", vi: "Kết quả này có vẻ không đúng", th: "ผลลัพธ์นี้ดูเหมือนไม่ถูกต้อง" },
  'res.dispute_done': { ko: "의견이 반영되었습니다.", en: "Thanks, your feedback was recorded.", zh: "您的意见已记录。", ja: "ご意見を記録しました。", vi: "Ý kiến của bạn đã được ghi nhận.", th: "บันทึกความเห็นของคุณแล้ว" },
  'res.score': { ko: '종합 점수', en: 'Overall score', zh: '综合得分', ja: '総合スコア', vi: 'Điểm tổng', th: 'คะแนนรวม' },
  'res.trial': { ko: '시험 단계의 산출이며 교정의 근거로 삼지 마십시오.', en: 'This is a trial output. Do not use it as a basis for correction.', zh: '此为测试阶段的结果，请勿作为纠正发音的依据。', ja: '試験段階の結果です。矯正の根拠にしないでください。', vi: 'Đây là kết quả thử nghiệm. Đừng dùng làm căn cứ để sửa phát âm.', th: 'นี่คือผลลัพธ์ช่วงทดลอง โปรดอย่าใช้เป็นเกณฑ์ในการแก้ไข' },
  'btn.again': { ko: '다시 말하기', en: 'Say it again', zh: '再说一次', ja: 'もう一度話す', vi: 'Nói lại', th: 'พูดอีกครั้ง' },
  'btn.results': { ko: '결과 보기', en: 'See results', zh: '查看结果', ja: '結果を見る', vi: 'Xem kết quả', th: 'ดูผลลัพธ์' },
  'btn.skipRecord': { ko: '녹음하지 않고 넘어가기', en: 'Continue without recording', zh: '不录音，继续', ja: '録音せずに進む', vi: 'Tiếp tục mà không ghi âm', th: 'ดำเนินการต่อโดยไม่อัดเสียง' },

  'skip.h': { ko: '녹음하지 않은 이유를 알려 주세요', en: "Why didn't you record?", zh: '请告诉我们您没有录音的原因', ja: '録音しなかった理由を教えてください', vi: 'Vì sao bạn không ghi âm?', th: 'ทำไมคุณจึงไม่อัดเสียง' },
  'skip.cannot_speak_now': { ko: '지금은 소리를 낼 수 없다', en: "I can't speak out loud right now", zh: '现在不方便出声', ja: '今は声を出せない', vi: 'Bây giờ tôi không thể nói thành tiếng', th: 'ตอนนี้ไม่สะดวกออกเสียง' },
  'skip.later': { ko: '나중에 하겠다', en: "I'll do it later", zh: '以后再说', ja: 'あとでやる', vi: 'Tôi sẽ làm sau', th: 'จะทำทีหลัง' },
  'skip.browsing': { ko: '그냥 둘러보는 중이다', en: 'Just looking around', zh: '只是随便看看', ja: '見ているだけ', vi: 'Chỉ đang xem thử', th: 'แค่ดูเฉย ๆ' },
  'skip.unsure': { ko: '잘 모르겠다', en: 'Not sure', zh: '不太清楚', ja: 'よくわからない', vi: 'Không chắc', th: 'ไม่แน่ใจ' },
  'skip.no_answer': { ko: '답하지 않음', en: 'Prefer not to say', zh: '不回答', ja: '答えない', vi: 'Không muốn trả lời', th: 'ไม่ตอบ' },

  'sum.h': { ko: '체험 요약', en: 'Your summary', zh: '体验总结', ja: '体験のまとめ', vi: 'Tóm tắt', th: 'สรุปผล' },
  'sum.none': { ko: '이번에는 결과를 받지 않았습니다.', en: 'You did not get a result this time.', zh: '本次没有获得结果。', ja: '今回は結果を受け取りませんでした。', vi: 'Lần này bạn chưa nhận được kết quả.', th: 'ครั้งนี้คุณยังไม่ได้รับผลลัพธ์' },
  'launch.badge': { ko: '출시 예정', en: 'Coming soon', zh: '即将上线', ja: '近日公開', vi: 'Sắp ra mắt', th: 'เร็ว ๆ นี้' },
  'launch.h': { ko: '이야기를 보며 따라 말하는 한국어 학습', en: 'Learn Korean by speaking along with a story', zh: '边看故事边跟读的韩语学习', ja: '物語を見ながらまねして話す韓国語学習', vi: 'Học tiếng Hàn bằng cách nói theo câu chuyện', th: 'เรียนภาษาเกาหลีด้วยการพูดตามเรื่องราว' },
  'launch.p': { ko: "연속되는 이야기를 보고 그 대사를 따라 말하며 발화에 대한 피드백을 받는 학습을 준비하고 있습니다.", en: "We are preparing a way to learn by watching a continuing story, saying its lines along with it, and getting feedback on your speech.", zh: "我们正在准备一种学习方式：观看连续的故事，跟读其中的台词，并获得对你口语的反馈。", ja: "続いていく物語を見ながらセリフをまねして話し、自分の発話へのフィードバックを受ける学習を準備しています。", vi: "Chúng tôi đang chuẩn bị cách học: xem một câu chuyện liên tục, nói theo lời thoại và nhận phản hồi về phần nói của bạn.", th: "เรากำลังเตรียมการเรียนรู้แบบดูเรื่องราวต่อเนื่อง พูดตามบทพูด และรับคำติชมเกี่ยวกับการพูดของคุณ" },
  'reg.label': { ko: '출시 소식을 받을 이메일 (선택)', en: 'Email for launch news (optional)', zh: '接收上线消息的邮箱（选填）', ja: 'リリースのお知らせを受け取るメール（任意）', vi: 'Email nhận tin ra mắt (không bắt buộc)', th: 'อีเมลสำหรับรับข่าวการเปิดตัว (ไม่บังคับ)' },
  'reg.btn': { ko: '사전 등록', en: 'Sign up', zh: '预先登记', ja: '事前登録', vi: 'Đăng ký trước', th: 'ลงทะเบียนล่วงหน้า' },
  'reg.format': { ko: '이메일 형식을 확인해 주세요.', en: 'Please check the email format.', zh: '请检查邮箱格式。', ja: 'メールアドレスの形式を確認してください。', vi: 'Vui lòng kiểm tra định dạng email.', th: 'โปรดตรวจสอบรูปแบบอีเมล' },
  'reg.closed': { ko: '사전 등록 접수가 종료되었습니다. 체험은 계속 이용할 수 있습니다.', en: 'Sign-ups are closed. You can still use the trial.', zh: '预先登记已结束。您仍可继续体验。', ja: '事前登録の受付は終了しました。体験は引き続きご利用いただけます。', vi: 'Đã ngừng nhận đăng ký trước. Bạn vẫn có thể tiếp tục dùng thử.', th: 'ปิดรับการลงทะเบียนล่วงหน้าแล้ว คุณยังคงทดลองใช้งานต่อได้' },
  'reg.store': { ko: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.', en: 'Could not save. Please try again shortly.', zh: '保存失败，请稍后重试。', ja: '保存できませんでした。しばらくしてから再度お試しください。', vi: 'Không lưu được. Vui lòng thử lại sau.', th: 'บันทึกไม่สำเร็จ โปรดลองอีกครั้งภายหลัง' },
  'sum.another': { ko: '다른 문장 해 보기', en: 'Try another sentence', zh: '试试其他句子', ja: 'ほかの文を試す', vi: 'Thử câu khác', th: 'ลองประโยคอื่น' },

  'done.h': { ko: '등록되었습니다', en: "You're signed up", zh: '登记成功', ja: '登録しました', vi: 'Đã đăng ký', th: 'ลงทะเบียนแล้ว' },
  'done.p': { ko: '출시 소식을 이 이메일로 알려 드리겠습니다.', en: "We'll send launch news to this email.", zh: '上线消息将发送至此邮箱。', ja: 'リリースのお知らせをこのメールにお送りします。', vi: 'Chúng tôi sẽ gửi tin ra mắt tới email này.', th: 'เราจะส่งข่าวการเปิดตัวไปยังอีเมลนี้' },

  'erase.h': { ko: '등록 정보 삭제 요청', en: 'Request deletion', zh: '申请删除登记信息', ja: '登録情報の削除依頼', vi: 'Yêu cầu xóa', th: 'ขอลบข้อมูล' },
  'erase.p': { ko: '등록한 이메일을 입력하면 그 주소로 확인 링크를 보냅니다. 링크를 누르면 등록자 명단에서 삭제됩니다.', en: "Enter the email you signed up with. We'll send a confirmation link to it; clicking the link removes it from the sign-up list.", zh: '输入登记的邮箱后，我们会向该地址发送确认链接。点击链接后即从登记名单中删除。', ja: '登録したメールアドレスを入力すると、確認リンクを送ります。リンクを押すと登録者名簿から削除されます。', vi: 'Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết xác nhận tới địa chỉ đó. Nhấn vào liên kết để xóa khỏi danh sách đăng ký.', th: 'กรอกอีเมลที่ลงทะเบียนไว้ เราจะส่งลิงก์ยืนยันไปยังที่อยู่นั้น เมื่อคลิกลิงก์ อีเมลจะถูกลบออกจากรายชื่อ' },
  'erase.hint': { ko: '익명 집계에는 이메일과 잇는 항목이 없어 등록 여부 기록은 되돌리지 않습니다.', en: "The anonymous statistics contain no field that links to your email, so the 'signed up' record there is not reversed.", zh: '匿名统计中没有与邮箱相关联的字段，因此其中的“是否登记”记录不会撤回。', ja: '匿名集計にはメールアドレスと結び付く項目がないため、登録有無の記録は元に戻しません。', vi: 'Thống kê ẩn danh không có mục nào liên kết với email của bạn, nên trạng thái “đã đăng ký” trong đó không được hoàn tác.', th: 'สถิตินิรนามไม่มีรายการที่เชื่อมโยงกับอีเมลของคุณ บันทึกสถานะ “ลงทะเบียนแล้ว” ในสถิตินั้นจึงไม่ถูกย้อนกลับ' },
  'erase.label': { ko: '이메일', en: 'Email', zh: '邮箱', ja: 'メールアドレス', vi: 'Email', th: 'อีเมล' },
  'erase.btn': { ko: '확인 링크 받기', en: 'Send confirmation link', zh: '发送确认链接', ja: '確認リンクを受け取る', vi: 'Gửi liên kết xác nhận', th: 'ส่งลิงก์ยืนยัน' },
  'erase.done': { ko: '요청을 받았습니다. 등록된 주소라면 확인 링크가 발송됩니다. 메일함을 확인해 주세요. 메일이 스팸함으로 분류될 수 있습니다.', en: 'Request received. If this address is registered, a confirmation link has been sent. Please check your inbox. The email may land in your spam folder.', zh: '已收到申请。如该地址已登记，确认链接将发送至该邮箱，请查收。邮件可能被归入垃圾邮件箱。', ja: '依頼を受け付けました。登録済みのアドレスであれば確認リンクが送信されます。メールをご確認ください。メールが迷惑メールフォルダに振り分けられる場合があります。', vi: 'Đã nhận yêu cầu. Nếu địa chỉ này đã đăng ký, liên kết xác nhận đã được gửi. Vui lòng kiểm tra hộp thư. Email có thể bị chuyển vào thư mục thư rác.', th: 'ได้รับคำขอแล้ว หากที่อยู่นี้ลงทะเบียนไว้ ระบบได้ส่งลิงก์ยืนยันแล้ว โปรดตรวจสอบกล่องจดหมาย อีเมลอาจถูกจัดไว้ในโฟลเดอร์สแปม' },
  'erase.send_err': { ko: '요청을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.', en: 'Could not send the request. Please try again shortly.', zh: '申请发送失败，请稍后重试。', ja: '依頼を送信できませんでした。しばらくしてから再度お試しください。', vi: 'Không gửi được yêu cầu. Vui lòng thử lại sau.', th: 'ส่งคำขอไม่สำเร็จ โปรดลองอีกครั้งภายหลัง' },
  'erase.processing': { ko: '처리 중…', en: 'Processing…', zh: '处理中……', ja: '処理中…', vi: 'Đang xử lý…', th: 'กำลังดำเนินการ…' },
  'erase.invalid': { ko: '링크가 유효하지 않거나 만료되었습니다. 삭제를 다시 요청해 주세요.', en: 'This link is invalid or has expired. Please request deletion again.', zh: '链接无效或已过期，请重新申请删除。', ja: 'リンクが無効か期限切れです。もう一度削除を依頼してください。', vi: 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu xóa lại.', th: 'ลิงก์ไม่ถูกต้องหรือหมดอายุ โปรดขอลบอีกครั้ง' },
  'erase.ok': { ko: '처리되었습니다. 등록자 명단에서 삭제되었습니다.', en: 'Done. Your email has been removed from the sign-up list.', zh: '已处理，您的邮箱已从登记名单中删除。', ja: '処理しました。登録者名簿から削除されました。', vi: 'Đã xong. Email của bạn đã bị xóa khỏi danh sách đăng ký.', th: 'เรียบร้อยแล้ว อีเมลของคุณถูกลบออกจากรายชื่อแล้ว' },
  'erase.retry': { ko: '처리하지 못했습니다. 잠시 후 링크를 다시 눌러 주세요.', en: 'Could not complete. Please open the link again shortly.', zh: '处理失败，请稍后再次点击链接。', ja: '処理できませんでした。しばらくしてからもう一度リンクを開いてください。', vi: 'Không hoàn tất được. Vui lòng mở lại liên kết sau.', th: 'ดำเนินการไม่สำเร็จ โปรดเปิดลิงก์อีกครั้งภายหลัง' },
  'home': { ko: '처음으로', en: 'Home', zh: '返回首页', ja: 'ホームへ', vi: 'Trang chủ', th: 'หน้าแรก' },
};
