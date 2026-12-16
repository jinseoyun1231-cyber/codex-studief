const form = document.querySelector('#schedule-form');
const titleInput = document.querySelector('#schedule-title');
const subjectInput = document.querySelector('#schedule-subject');
const dueDateInput = document.querySelector('#schedule-due-date');
const titleError = document.querySelector('#title-error');
const storageError = document.querySelector('#storage-error');
const list = document.querySelector('#schedule-list');
const groupingInput = document.querySelector('#schedule-grouping');
const filterInput = document.querySelector('#schedule-filter');
const emptyMessage = document.querySelector('#empty-message');
const remainingCount = document.querySelector('#remaining-count');
const storageKey = 'studief-schedules';
const subjects = [
  '국어', '수학', '영어', '한국사', '통합사회', '통합과학',
  '과학탐구실험', '정보', '기술·가정', '체육', '음악', '미술',
];

let schedules = loadSchedules();
let grouping = 'added';
let filter = 'all';

// 브라우저가 사용하는 시간대에서 오늘 또는 내일의 날짜를 구한다.
function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function fillDefaultDueDate() {
  if (!dueDateInput.value && !dueDateInput.validity.badInput) {
    dueDateInput.value = localDate(1);
  }
}

// 과목, 정렬 기준, 필터에서 같은 검색과 키보드 동작을 사용한다.
function setupDropdown(input, choices, onSelect) {
  const dropdown = input.parentElement;
  const menu = dropdown.querySelector('.dropdown-menu');
  const options = dropdown.querySelector('.dropdown-options');
  const empty = dropdown.querySelector('.dropdown-empty');
  let matches = [];
  let activeIndex = -1;
  let isTyping = false;
  let selectedLabel = onSelect ? choices[0][1] : '';

  if (onSelect) input.value = selectedLabel;

  function closeMenu() {
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activeIndex = -1;
    isTyping = false;

    // 정렬 기준과 필터의 검색어를 지우고 마지막으로 선택한 값을 보여 준다.
    if (onSelect) input.value = selectedLabel;
  }

  function choose([value, label]) {
    input.value = label;
    selectedLabel = label;
    closeMenu();
    if (onSelect) onSelect(value);
    input.focus();
  }

  function showOptions(query) {
    const prefixMatches = choices.filter(([, label]) => label.startsWith(query));
    const substringMatches = choices.filter(([, label]) => label.includes(query) && !label.startsWith(query));
    matches = [...prefixMatches, ...substringMatches];
    options.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    activeIndex = -1;

    matches.forEach((choice, index) => {
      const option = document.createElement('li');
      option.id = `${options.id}-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.textContent = choice[1];
      option.addEventListener('mousedown', (event) => event.preventDefault());
      option.addEventListener('click', () => choose(choice));
      options.append(option);
    });

    empty.hidden = matches.length > 0;
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  input.addEventListener('focus', () => {
    if (onSelect) input.select();
  });

  input.addEventListener('click', () => {
    if (!menu.hidden) return;
    showOptions(onSelect ? '' : input.value.trim());
    if (onSelect) input.select();
  });

  input.addEventListener('input', () => {
    isTyping = true;
    showOptions(input.value.trim());
  });

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const canAutocomplete = !menu.hidden && input.value.trim() && matches.length && (isTyping || !onSelect);

    if (event.key === 'Tab') {
      if (!event.shiftKey && canAutocomplete) choose(matches[0]);
      else closeMenu();
    }

    if (event.key === 'Escape') closeMenu();

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (menu.hidden) showOptions(onSelect ? '' : input.value.trim());
      if (!matches.length) return;

      options.children[activeIndex]?.setAttribute('aria-selected', 'false');
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = activeIndex < 0 && step < 0 ? matches.length - 1 : activeIndex + step;
      activeIndex = Math.max(0, Math.min(nextIndex, matches.length - 1));
      const option = options.children[activeIndex];
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }

    if (event.key === 'Enter' && (activeIndex >= 0 || (onSelect && !menu.hidden))) {
      event.preventDefault();
      const match = matches[Math.max(0, activeIndex)];
      if (match) choose(match);
    }
  });

  input.addEventListener('blur', (event) => {
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) closeMenu();
  });

  document.addEventListener('click', (event) => {
    if (!menu.hidden && !dropdown.contains(event.target)) closeMenu();
  });

  return closeMenu;
}

// 브라우저에 저장한 문자열을 다시 배열로 읽어 온다.
function loadSchedules() {
  try {
    const savedSchedules = localStorage.getItem(storageKey);
    return savedSchedules ? JSON.parse(savedSchedules) : [];
  } catch {
    storageError.textContent = '저장된 일정을 불러올 수 없어요.';
    return [];
  }
}

// 저장이 성공한 뒤 화면에 바뀐 목록을 표시한다.
function saveSchedules(nextSchedules) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextSchedules));
  } catch {
    storageError.textContent = '일정을 저장할 수 없어요. 브라우저의 저장 설정을 확인해 주세요.';
    return false;
  }

  storageError.textContent = '';
  schedules = nextSchedules;
  renderSchedules();
  return true;
}

// 각 항목의 버튼은 화면 순서와 관계없이 저장된 배열의 위치를 사용한다.
function createScheduleItem(schedule, index) {
  const item = document.createElement('li');
  item.className = 'schedule-item';

  const details = document.createElement('div');
  const title = document.createElement('strong');
  title.className = 'schedule-title';
  title.textContent = schedule.title;
  details.append(title);

  const metadata = document.createElement('div');
  metadata.className = 'schedule-meta';

  if (schedule.subject) {
    const subject = document.createElement('span');
    subject.className = 'schedule-subject';
    subject.textContent = schedule.subject;
    metadata.append(subject);
  }

  if (schedule.dueDate) {
    const dueDate = document.createElement('time');
    dueDate.className = 'schedule-date';
    dueDate.dateTime = schedule.dueDate;
    dueDate.textContent = `마감 ${schedule.dueDate}`;
    metadata.append(dueDate);
  }

  if (metadata.childElementCount) details.append(metadata);
  item.append(details);

  if (schedule.completed) {
    item.classList.add('completed');
    const status = document.createElement('span');
    status.className = 'completed-label';
    status.textContent = '완료됨';
    item.append(status);
  } else {
    const completeButton = document.createElement('button');
    completeButton.type = 'button';
    completeButton.textContent = '완료';
    completeButton.setAttribute('aria-label', `${schedule.title} 완료`);
    completeButton.addEventListener('click', () => {
      const nextSchedules = [...schedules];
      nextSchedules[index] = { ...schedule, completed: true };
      if (saveSchedules(nextSchedules)) {
        const nextFocus = document.getElementById(`schedule-delete-${index}`) || filterInput;
        nextFocus.focus();
      }
    });
    item.append(completeButton);
  }

  const deleteButton = document.createElement('button');
  deleteButton.id = `schedule-delete-${index}`;
  deleteButton.type = 'button';
  deleteButton.textContent = '삭제';
  deleteButton.setAttribute('aria-label', `${schedule.title} 삭제`);
  deleteButton.addEventListener('click', () => {
    const nextSchedules = schedules.filter((_, itemIndex) => itemIndex !== index);
    if (saveSchedules(nextSchedules)) {
      titleInput.focus();
    }
  });
  item.append(deleteButton);
  return item;
}

function renderSchedules() {
  list.replaceChildren();
  const today = localDate();
  const groups = new Map();

  schedules.forEach((schedule, index) => {
    const completion = schedule.completed ? 'completed' : 'pending';
    // 마감일이 오늘보다 이전인 경우에만 지난 일정으로 본다.
    const isOverdue = schedule.dueDate && schedule.dueDate < today;
    const deadline = isOverdue ? 'overdue' : 'current';
    if (filter !== 'all' && filter !== completion && filter !== deadline) return;

    const key = grouping === 'added' ? '' : schedule[grouping] || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(createScheduleItem(schedule, index));
  });

  // 날짜는 빠른 순, 과목은 이름순으로 표시하고 미지정 항목은 끝에 둔다.
  const groupKeys = [...groups.keys()].filter(Boolean).sort((first, second) => first.localeCompare(second, 'ko'));
  if (groups.has('')) groupKeys.push('');

  groupKeys.forEach((key) => {
    const items = document.createElement('ul');
    items.className = 'schedule-list';
    items.append(...groups.get(key));

    if (grouping === 'added') {
      list.append(items);
      return;
    }

    const group = document.createElement('div');
    group.className = 'schedule-group';
    const heading = document.createElement('h3');
    const unassignedLabel = grouping === 'dueDate' ? '마감일 없음' : '과목 없음';
    heading.textContent = key || unassignedLabel;
    group.append(heading, items);
    list.append(group);
  });

  emptyMessage.textContent = schedules.length ? '조건에 맞는 일정이 없어요.' : '추가한 일정이 없어요.';
  emptyMessage.hidden = groups.size > 0;
  remainingCount.textContent = schedules.filter((schedule) => !schedule.completed).length;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  closeSubjectDropdown();
  const title = titleInput.value.trim();
  const subject = subjectInput.value.trim();
  const dueDate = dueDateInput.value || localDate(1);

  // 공백만 입력한 제목도 빈 제목으로 처리한다.
  if (!title) {
    titleInput.setAttribute('aria-invalid', 'true');
    titleError.textContent = '일정 제목을 입력해 주세요.';
    titleInput.focus();
    return;
  }

  const schedule = { title, subject, dueDate, completed: false };
  if (saveSchedules([...schedules, schedule])) {
    form.reset();
    fillDefaultDueDate();
    titleInput.focus();
  }
});

titleInput.addEventListener('input', () => {
  if (titleInput.value.trim()) {
    titleInput.removeAttribute('aria-invalid');
    titleError.textContent = '';
  }
});

const closeSubjectDropdown = setupDropdown(subjectInput, subjects.map((subject) => [subject, subject]));

setupDropdown(groupingInput, [
  ['added', '추가순'],
  ['dueDate', '마감일별'],
  ['subject', '과목별'],
], (value) => {
  grouping = value;
  renderSchedules();
});

setupDropdown(filterInput, [
  ['all', '전체'],
  ['pending', '미완료'],
  ['completed', '완료'],
  ['overdue', '마감일 지남'],
  ['current', '마감일 지나지 않음'],
], (value) => {
  filter = value;
  renderSchedules();
});
dueDateInput.addEventListener('change', fillDefaultDueDate);
dueDateInput.addEventListener('blur', fillDefaultDueDate);

fillDefaultDueDate();
renderSchedules();
