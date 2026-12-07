/**
* Template Name: Mentor
* Template URL: https://bootstrapmade.com/mentor-free-education-bootstrap-theme/
* Updated: Aug 07 2024 with Bootstrap v5.3.3
* Author: BootstrapMade.com
* License: https://bootstrapmade.com/license/
*/

(function() {
  "use strict";

  /**
   * Apply .scrolled class to the body as the page is scrolled down
   */
  function toggleScrolled() {
    const selectBody = document.querySelector('body');
    const selectHeader = document.querySelector('#header');
    if (!selectHeader.classList.contains('scroll-up-sticky') && !selectHeader.classList.contains('sticky-top') && !selectHeader.classList.contains('fixed-top')) return;
    window.scrollY > 100 ? selectBody.classList.add('scrolled') : selectBody.classList.remove('scrolled');
  }

  document.addEventListener('scroll', toggleScrolled);
  window.addEventListener('load', toggleScrolled);

  /**
   * Mobile nav toggle
   */
  const mobileNavToggleBtn = document.querySelector('.mobile-nav-toggle');

  function mobileNavToogle() {
    const isActive = document.querySelector('body').classList.toggle('mobile-nav-active');
    if (mobileNavToggleBtn) {
      mobileNavToggleBtn.classList.toggle('bi-list');
      mobileNavToggleBtn.classList.toggle('bi-x');
      mobileNavToggleBtn.setAttribute('aria-expanded', String(isActive));
      mobileNavToggleBtn.setAttribute('aria-label', isActive ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
    }
  }
  if (mobileNavToggleBtn) {
    mobileNavToggleBtn.addEventListener('click', mobileNavToogle);
  }

  /**
   * Hide mobile nav on same-page/hash links
   */
  document.querySelectorAll('#navmenu a').forEach(navmenu => {
    navmenu.addEventListener('click', () => {
      if (document.querySelector('.mobile-nav-active')) {
        mobileNavToogle();
      }
    });

  });

  /**
   * Toggle mobile nav dropdowns
   */
  document.querySelectorAll('.navmenu .toggle-dropdown').forEach(navmenu => {
    navmenu.addEventListener('click', function(e) {
      e.preventDefault();
      this.parentNode.classList.toggle('active');
      this.parentNode.nextElementSibling.classList.toggle('dropdown-active');
      e.stopImmediatePropagation();
    });
  });

  /**
   * Preloader
   */
  const preloader = document.querySelector('#preloader');
  if (preloader) {
    window.addEventListener('load', () => {
      preloader.remove();
    });
  }

  /**
   * Scroll top button
   */
  let scrollTop = document.querySelector('.scroll-top');

  function toggleScrollTop() {
    if (scrollTop) {
      window.scrollY > 100 ? scrollTop.classList.add('active') : scrollTop.classList.remove('active');
    }
  }
  scrollTop.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });

  window.addEventListener('load', toggleScrollTop);
  document.addEventListener('scroll', toggleScrollTop);

  /**
   * Animation on scroll function and init
   */
  function aosInit() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    AOS.init({
      duration: 600,
      easing: 'ease-in-out',
      once: true,
      mirror: false
    });
  }
  window.addEventListener('load', aosInit);

  /**
   * Initiate glightbox
   */
  const glightbox = GLightbox({
    selector: '.glightbox'
  });

  /**
   * Initiate Pure Counter
   */
  new PureCounter();

  /**
   * Init swiper sliders
   */
  function initSwiper() {
    document.querySelectorAll(".init-swiper").forEach(function(swiperElement) {
      let config = JSON.parse(
        swiperElement.querySelector(".swiper-config").innerHTML.trim()
      );

      if (swiperElement.classList.contains("swiper-tab")) {
        initSwiperWithCustomPagination(swiperElement, config);
      } else {
        new Swiper(swiperElement, config);
      }
    });
  }

  window.addEventListener("load", initSwiper);

})();
(function($) {
  "use strict";
  function checkInput(el) {
      if ($(el).val().trim() !== "") {
          $(el).addClass('has-val');
      } else {
          $(el).removeClass('has-val');
      }
  }

  $('.input100').each(function() {
      checkInput(this);

      $(this).on('blur input change', function() {
          checkInput(this);
      });
  });

  // Handle late autofill
  setTimeout(function() {
      $('.input100').each(function() {
          checkInput(this);
      });
  }, 500);
  var input = $('.validate-input .input100');
  $('.validate-form').on('submit', function() {
      var check = true;
      for (var i = 0; i < input.length; i++) {
          if (validate(input[i]) == false) {
              showValidate(input[i]);
              check = false;
          }
      }
      return check;
  });
  $('.validate-form .input100').each(function() {
      $(this).focus(function() {
          hideValidate(this);
      });
  });
  function validate(input) {
      if ($(input).attr('type') == 'email' || $(input).attr('name') == 'email') {
          if ($(input).val().trim().match(/^([a-zA-Z0-9_\-\.]+)@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.)|(([a-zA-Z0-9\-]+\.)+))([a-zA-Z]{1,5}|[0-9]{1,3})(\]?)$/) == null) {
              return false;
          }
      } else {
          if ($(input).val().trim() == '') {
              return false;
          }
      }
  }
  function showValidate(input) {
      var thisAlert = $(input).parent();
      $(thisAlert).addClass('alert-validate');
  }
  function hideValidate(input) {
      var thisAlert = $(input).parent();
      $(thisAlert).removeClass('alert-validate');
  }
  var showPass = 0;
  $('.btn-show-pass').on('click', function() {
      if (showPass == 0) {
          $(this).next('input').attr('type', 'text');
          $(this).find('i').removeClass('zmdi-eye');
          $(this).find('i').addClass('zmdi-eye-off');
          showPass = 1;
      } else {
          $(this).next('input').attr('type', 'password');
          $(this).find('i').addClass('zmdi-eye');
          $(this).find('i').removeClass('zmdi-eye-off');
          showPass = 0;
      }
  });
}

)(jQuery)

var ehExplorer = navigator.userAgent.toLowerCase().indexOf('msie')!=-1?1:0;
var janela;
if(ehExplorer){
  try{
    janela = dialogArguments;
  }catch(ee){}
}else{
  janela = window.opener;
}

jQuery(document).ready(function(){
  /*Para IE8*/
  jQuery('#barra_navegacao li:last-child a').css('background-image', 'none');	

  /*adiciona/remove Altocontraste*/
  if((janela && janela.acessibilidade) || 
      (parent.window != window && parent.window.acessibilidade)){
    altocontraste();
  }else{
    removeAltocontraste();
  }
});

for(var i = 0; i < parent.frames.length;i++){
  if(parent.frames[i].window == window){
    window.idFrame = i;
  }
}

function altocontraste(){
  window.acessibilidade = true;
  jQuery('body').each(function(){
    jQuery(this).addClass('acessibilidade');
  });

  //Avaliação Institucional
  var iFrame =  window.parent.document.getElementById('frameDialog');		
  if ( iFrame.contentDocument ) 
  { // FF
    iFrame.contentDocument.getElementsByTagName('body')[0].className = 'acessibilidade';
  }
  else if ( iFrame.contentWindow ) 
  { // IE
    iFrame.contentWindow.getElementsByTagName('body')[0].className = 'acessibilidade';
  }

  for(var i = 0; i < window.frames.length;i++){
    if(window.frames[i] && window.frames[i].altocontraste){
      window.frames[i].altocontraste();
    }
  }		
}

function removeAltocontraste(){
  window.acessibilidade = false;	
  jQuery('body').each(function(){
    jQuery(this).removeClass('acessibilidade');
  });
  for(var i = 0; i < window.frames.length;i++){
    if(window.frames[i] && window.frames[i].removeAltocontraste){
      window.frames[i].removeAltocontraste();
    }
  }
}	
function foco() {
  ativo = -1;
  if (document.forms.length > 0) {
	for (i = 0; i < document.forms[0].length; i++) {
	  if (!document.forms[0].elements[i].disabled &&
		  (document.forms[0].elements[i].type == "text" ||
	   document.forms[0].elements[i].type == "password")) {
		ativo = i;
		break;
	  }
	}
	if (ativo > -1)
	  document.forms[0].elements[ativo].focus();
  }
}

agente=navigator.userAgent.toLowerCase();
ehExplorer=agente.indexOf('msie')!=-1?1:0;
ehOpera=agente.indexOf('opera')==-1?0:1;
var janela = (ehExplorer==1 && ehOpera==0)? this.dialogArguments : this.opener;
if(janela==null) {
  document.write("<div class='container_barra_navegacao'><div id='barra_navegacao'><ul>");


    document.write("<li><a href='javascript: void(0);' class='no-link'>Matrícula </a></li>");


  document.write("<li><a class='link_barra_navegacao' href='javascript: parent.selecionarSuperTransacao(479);'>Matrícula </a></li>");


    document.write("<li><a href='javascript: void(0);' class='no-link'>Matrícula On Line</a></li>");


  document.write("</ul></div></div>");
}

;

  /**
  * Requires the "PHP Email Form" library
  * The "PHP Email Form" library is available only in the pro version of the template
  * The library should be uploaded to: vendor/php-email-form/php-email-form.php
  * For more info and help: https://bootstrapmade.com/php-email-form/
  */

  // Replace contact@example.com with your real receiving email address
  $receiving_email_address = 'contact@example.com';

  if( file_exists($php_email_form = '../assets/vendor/php-email-form/php-email-form.php' )) {
    include( $php_email_form );
  } else {
    die( 'Unable to load the "PHP Email Form" Library!');
  }

