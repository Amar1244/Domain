const filterButtons = document.querySelectorAll('[data-filter]');
filterButtons.forEach(button => {
  button.addEventListener('click', () => {
    filterButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelectorAll('[data-category]').forEach(project => {
      project.hidden = button.dataset.filter !== 'all' && project.dataset.category !== button.dataset.filter;
    });
  });
});

const previewButtons = document.querySelectorAll('[data-preview]');
previewButtons.forEach(button => {
  button.addEventListener('click', () => {
    previewButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelector('#preview-title').textContent = button.dataset.title;
    document.querySelector('#preview-text').textContent = button.dataset.preview;
  });
});

const brief = document.querySelector('#brief');
if (brief) {
  const service = new URLSearchParams(location.search).get('service');
  if (Array.from(brief.elements.service.options).some(option => option.value === service)) {
    brief.elements.service.value = service;
  }
  brief.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(brief);
    const content = [
      'Project brief', '',
      'Name: ' + fields.get('name'),
      'Email: ' + fields.get('email'),
      'Service: ' + fields.get('service'), '',
      fields.get('description')
    ].join('\n');
    const file = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = file;
    link.download = 'project-brief.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
    document.querySelector('#brief-status').textContent = 'Your project brief is ready to share.';
  });
}
