'use strict';

{
  const services = {
    website: ['A website', 'What should the website help people do? For example, book an appointment, buy something, or send an enquiry.'],
    software: ['Custom software', 'What does your team do manually today that you want the software to handle?'],
    ai: ['An AI chatbot or automation', 'What would you like to automate first? For example, answering Instagram enquiries, booking appointments, or following up with leads.'],
    other: ['Something else', 'Tell me a little about what you’re trying to build.']
  };
  const botIcon = '<img class="lead-bot-icon" src="/assets/images/chat-robot.webp" width="192" height="192" alt="">';
  const widget = document.createElement('div');
  widget.className = 'lead-chat';
  widget.innerHTML = `
    <section class="lead-chat-panel" id="lead-chat-panel" aria-labelledby="lead-chat-title" hidden>
      <header>
        <span class="lead-bot-avatar">${botIcon}</span><h2 id="lead-chat-title">HiNexus Assistant</h2>
        <button type="button" class="lead-chat-close" aria-label="Close chat">×</button>
      </header>
      <div class="lead-chat-body">
        <ol class="lead-chat-log" role="log" aria-label="Conversation">
          <li>Hi! I can help you get started with a project. What should I call you?</li>
        </ol>
        <div class="lead-chat-options" role="group" aria-label="What do you need?" hidden></div>
      </div>
      <form class="lead-chat-composer">
        <input type="text" aria-label="Your name" placeholder="Your name" autocomplete="name" maxlength="100" required>
        <button type="submit" class="lead-chat-primary">Send</button>
        <button type="button" class="lead-chat-skip" hidden>Skip for now</button>
      </form>
      <p class="lead-chat-status" role="status"></p>
    </section>
    <button type="button" class="lead-chat-launch lead-chat-primary" aria-controls="lead-chat-panel" aria-expanded="false" aria-label="Chat with us" title="Chat with us">${botIcon}</button>
  `;
  document.body.append(widget);

  const panel = widget.querySelector('.lead-chat-panel');
  const launch = widget.querySelector('.lead-chat-launch');
  const close = widget.querySelector('.lead-chat-close');
  const body = widget.querySelector('.lead-chat-body');
  const log = widget.querySelector('.lead-chat-log');
  const form = widget.querySelector('form');
  const input = form.querySelector('input');
  const send = form.querySelector('[type="submit"]');
  const skip = form.querySelector('.lead-chat-skip');
  const options = widget.querySelector('.lead-chat-options');
  const status = widget.querySelector('.lead-chat-status');
  const serviceButtons = Object.entries(services).map(([service, [label]]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.service = service;
    button.textContent = label;
    options.append(button);
    return button;
  });
  let stage = 'name';
  let name = '';
  let id;
  let pending = false;

  // crypto.randomUUID is missing on plain http pages; getRandomValues works everywhere.
  function newId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = bytes[6] & 15 | 64;
    bytes[8] = bytes[8] & 63 | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  }

  function focusNext() {
    if (panel.hidden) return;
    if (pending || stage === 'done') close.focus();
    else if (stage === 'service') serviceButtons[0].focus();
    else input.focus();
  }

  function scrollToLatest() {
    body.scrollTop = body.scrollHeight;
  }

  function toggle(open) {
    panel.hidden = !open;
    launch.setAttribute('aria-expanded', String(open));
    if (open) {
      scrollToLatest();
      focusNext();
    } else {
      launch.focus();
    }
  }

  function message(text, fromVisitor = false) {
    const item = document.createElement('li');
    if (fromVisitor) item.className = 'lead-chat-visitor';
    const speaker = document.createElement('span');
    speaker.className = 'lead-chat-speaker';
    speaker.textContent = fromVisitor ? 'You: ' : 'HiNexus Assistant: ';
    item.append(speaker, text);
    log.append(item);
  }

  async function advance(next, answer, prompt) {
    pending = true;
    form.hidden = true;
    options.hidden = true;
    message(answer, true);
    const typing = document.createElement('li');
    typing.className = 'lead-chat-typing';
    typing.setAttribute('aria-label', 'HiNexus Assistant is typing');
    typing.innerHTML = '<i></i><i></i><i></i>';
    log.append(typing);
    scrollToLatest();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await new Promise(resolve => setTimeout(resolve, 480));
    }
    typing.remove();
    pending = false;
    message(prompt);
    stage = next;
    form.hidden = next === 'service' || next === 'done';
    options.hidden = next !== 'service';
    skip.hidden = next !== 'brief';
    if (next === 'phone' || next === 'brief') {
      const label = next === 'phone' ? 'Your phone number' : 'Tell us about your project';
      input.type = next === 'phone' ? 'tel' : 'text';
      input.autocomplete = next === 'phone' ? 'tel' : 'off';
      input.maxLength = next === 'phone' ? 32 : 1000;
      input.placeholder = label;
      input.setAttribute('aria-label', label);
    }
    input.value = '';
    scrollToLatest();
    focusNext();
  }

  async function save(details) {
    pending = true;
    const controls = stage === 'service' ? serviceButtons : [input, send, skip];
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Saving…';
    try {
      id ??= newId();
      const response = await fetch('/api/chat-lead', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({id, ...details}),
        signal: AbortSignal.timeout(10000)
      });
      if (response.status === 400 && details.action === 'contact') {
        status.textContent = 'Enter a valid mobile number. For international numbers, include + and the country code.';
        return false;
      }
      if (!response.ok || !(await response.json()).ok) throw new Error('Save failed');
      status.textContent = '';
      return true;
    } catch {
      status.textContent = 'Couldn’t save your reply. Please try again.';
      return false;
    } finally {
      pending = false;
      controls.forEach(control => { control.disabled = false; });
    }
  }

  // While the enquiry form is at the bottom of the screen, the button would sit on its fields.
  const enquiry = document.querySelector('.brief-grid form');
  if (enquiry) {
    new IntersectionObserver(entries => {
      const over = entries.at(-1).isIntersecting;
      widget.classList.toggle('over-form', over);
      document.documentElement.classList.toggle('chat-over-form', over);
    },
      {rootMargin: '-82% 0px 0px 0px'}).observe(enquiry);
  }

  launch.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  widget.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) toggle(false);
  });

  function finish(answer) {
    status.textContent = '';
    advance('done', answer, 'Thanks! The HiNexus team will follow up on the number you shared.');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = input.value.trim();
    if (pending || !value) return;
    if (stage === 'name') {
      name = value;
      advance('phone', value, 'Thanks, ' + name + '. What phone number can our team use to follow up? We save your name, number and answers here only so we can contact you about your project.');
    } else if (stage === 'phone') {
      if (await save({action: 'contact', name, phone: value})) {
        const ending = value.replace(/\D/g, '').slice(-4);
        advance('service', 'Phone ending in ' + ending, 'Got it. What do you need help with?');
      } else {
        focusNext();
      }
    } else if (stage === 'brief') {
      if (await save({action: 'brief', brief: value})) finish(value);
      else focusNext();
    }
  });

  options.addEventListener('click', async event => {
    const button = event.target.closest('button[data-service]');
    if (pending || stage !== 'service' || !button) return;
    const service = button.dataset.service;
    if (await save({action: 'service', service})) advance('brief', ...services[service]);
    else if (!panel.hidden) button.focus();
  });

  skip.addEventListener('click', () => finish('I’ll share the details later.'));
}
