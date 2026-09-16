function validarCPF() {
    const cpfInput = document.getElementById('cpf');
    const cpfError = document.getElementById('cpf-error'); // Obtém o elemento de erro existente
    const cpf = cpfInput.value.replace(/\D/g, '');

    cpfError.textContent = '';
    cpfError.style.display = 'none';

    if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) {
        cpfError.textContent = "CPF inválido.";
        cpfError.style.display = 'block';
        return false;
    }

    let soma = 0, resto;
    for (let i = 1; i <= 9; i++) soma += parseInt(cpf.substring(i - 1, i)) * (11 - i);
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(cpf.substring(9, 10))) {
        cpfError.textContent = "CPF inválido.";
        cpfError.style.display = 'block';
        return false;
    }

    soma = 0;
    for (let i = 1; i <= 10; i++) soma += parseInt(cpf.substring(i - 1, i)) * (12 - i);
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(cpf.substring(10, 11))) {
        cpfError.textContent = "CPF inválido.";
        cpfError.style.display = 'block';
        return false;
    }

    cpfError.textContent = "";
    cpfError.style.display = 'none';
    return true;
}

function validarTelefone() {
    const telefoneInput = document.getElementById('telefone');
    const telefoneError = document.getElementById('telefone-error'); // Obtém o elemento de erro existente
    const telefone = telefoneInput.value;
    const regex = /^\(\d{2}\)\d{5}-\d{4}$/;

    telefoneError.textContent = '';
    telefoneError.style.display = 'none';

    if (!regex.test(telefone)) {
        telefoneError.textContent = "Telefone inválido";
        telefoneError.style.display = 'block';
        return false;
    }

    telefoneError.textContent = "";
    telefoneError.style.display = 'none';
    return true;
}

function validarRG() {
    const rgInput = document.getElementById('rg');
    const rgError = document.getElementById('rg-error'); // Obtém o elemento de erro existente
    const rg = rgInput.value.replace(/\D/g, '');

    rgError.textContent = '';
    rgError.style.display = 'none';

    if (rg.length < 7 || rg.length > 12) {
        rgError.textContent = "RG inválido.";
        rgError.style.display = 'block';
        return false;
    }

    rgError.textContent = "";
    rgError.style.display = 'none';
    return true;
}

function validarEmail() {
    const emailInput = document.getElementById('email');
    const emailError = document.getElementById('email-error'); // Obtém o elemento de erro existente
    const email = emailInput.value;
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    emailError.textContent = '';
    emailError.style.display = 'none';

    if (!regex.test(email)) {
        emailError.textContent = "E-mail inválido.";
        emailError.style.display = 'block';
        return false;
    }

    emailError.textContent = "";
    emailError.style.display = 'none';
    return true;
}

function validarCEP() {
    const cepInput = document.getElementById('cep');
    const cepError = document.getElementById('cep-error'); // Obtém o elemento de erro existente
    const cep = cepInput.value.replace(/\D/g, '');
    const regex = /^[0-9]{5}-?[0-9]{3}$/;

    cepError.textContent = '';
    cepError.style.display = 'none';

    if (!regex.test(cep)) {
        cepError.textContent = "CEP inválido.";
        cepError.style.display = 'block';
        return false;
    }

    cepError.textContent = "";
    cepError.style.display = 'none';
    return true;
}