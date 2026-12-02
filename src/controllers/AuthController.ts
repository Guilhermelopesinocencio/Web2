import express, { Request, Response } from "express";
import { AuthService } from "../services/AuthService";
import * as yup from "yup";
import { AppDataSource } from "../data-source";
import { User } from "../entity/Users";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { verifyToken } from "../middlewares/authMiddleware";
import { Situation } from "../entity/Situations";



const router = express.Router();

router.post("/", async (req: Request, res: Response) => {
    try {

        const { email, password } = req.body;


        if (!email || !password) {
            return res.status(400).json({ message: "Email e senha são obrigatórios." });
        }



        //Criar uma instancia do seriço de autenticação
        const authService = new AuthService();

        //chamar o metodo de login para validar as credenciasi e obter os dados do usuario
        const userData = await authService.login(email, password);


        res.status(200).json({
            message: "Login realizado com sucesso",
            user: userData
        });

        return;

    } catch (error: any) {
        res.status(401).json({
            message: error.message || "Erro ao realizar login. Verifique suas credenciais e tente novamente.",
        });
        return;
    }


});


// Rota para validar o token JWT
router.get("/validate-token", verifyToken, async (req: Request, res: Response) => {
    res.status(200).json({
        message: "Token válido!",
        userId: (req as any).userId,
    });


});



// Rota POST para criar um novo usuário
router.post("/new-users", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            name: yup.string()
                .trim()
                .required("O nome é obrigatório!")
                .min(3, "O nome deve ter no mínimo 3 caracteres!"),
            email: yup.string()
                .trim()
                .email("O email deve ser válido!")
                .required("O email é obrigatório!"),
            password: yup.string()
                .required("A senha é obrigatória!")
                .min(6, "A senha deve ter no mínimo 6 caracteres!"),
            situation: yup.number()
                .required("A situação é obrigatória!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);
        const situationRepository = AppDataSource.getRepository(Situation);

        // Verificar se o email já está cadastrado
        const existingUser = await userRepository.findOne({
            where: { email: validatedData.email },
        });

        if (existingUser) {
            res.status(400).json({
                message: "Já existe um usuário cadastrado com esse email!",
            });
            return;
        }

        // Verificar se a situação informada existe
        const situation = await situationRepository.findOneBy({ id: validatedData.situation });

        if (!situation) {
            res.status(400).json({
                message: "A situação informada não existe!",
            });
            return;
        }

        // A criptografia da senha é feita pelo hook @BeforeInsert da entidade User
        const newUser = userRepository.create({
            name: validatedData.name,
            email: validatedData.email,
            password: validatedData.password,
            situation: situation,
        });

        await userRepository.save(newUser);

        // Não devolver a senha na resposta
        res.status(201).json({
            message: "Usuário criado com sucesso!",
            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email,
                situation: newUser.situation,
            },
        });
        return;

    } catch (error) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        console.log(error);
        res.status(500).json({
            message: "Erro ao criar usuário!",
        });
        return;
    }
});



//rota para recuperar senha
router.post("/recover-password", async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            urlRecoverPassword: yup.string()
                .trim()
                .required("O campo urlRecoverPassword é obrigatório!"),
            email: yup.string()
                .trim()
                .email("O campo email deve ser um email válido!")
                .required("O campo email é obrigatório!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);

        const user = await userRepository.findOneBy({ email: validatedData.email });

        if (!user) {
            res.status(404).json({
                message: "Usuário não encontrado!",
            });
            return;
        }

        //gerar um token aleatorio para recuperar a senha
        user.recoverPassword = crypto.randomBytes(20).toString("hex");

        //salvar o token no banco de dados
        await userRepository.save(user);

        // Montar o link de recuperação uma única vez
        const link = `${validatedData.urlRecoverPassword}?email=${validatedData.email}&key=${user.recoverPassword}`;

        // Nome da empresa vem do .env (APP="Guilherme Software")
        const empresa = process.env.APP || "Guilherme Software";

        //criar variavel com as credenciais do serviço para enviar email
        const transport = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: Number(process.env.EMAIL_PORT),
            secure: false,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });

        // criar a variavel com o conteudo do email
        const mensagemContent = {
            from: process.env.EMAIL_FROM,
            to: user.email,
            subject: "Recuperar Senha",
            text: `Prezado(a) ${user.name}\n\n` +
                `Informamos que a sua solicitação de alteração de senha foi recebida com sucesso.\n\n` +
                `Clique no link para criar uma nova senha em nosso sistema: ${link}\n\n` +
                `Esta mensagem foi enviada a você pela empresa ${empresa}.\n\n` +
                `Você está recebendo porque está cadastrado no banco de dados da empresa ${empresa}. ` +
                `Nenhum e-mail enviado pela empresa ${empresa} tem arquivos anexados ou solicita o preenchimento de senhas e informações cadastrais.`,
            html: `
                <p>Prezado(a) ${user.name}</p>
                <p>Informamos que a sua solicitação de alteração de senha foi recebida com sucesso.</p>
                <p>Clique no link para criar uma nova senha em nosso sistema: <a href="${link}">${link}</a></p>
                <p>Esta mensagem foi enviada a você pela empresa ${empresa}.</p>
                <p>Você está recebendo porque está cadastrado no banco de dados da empresa ${empresa}.
                Nenhum e-mail enviado pela empresa ${empresa} tem arquivos anexados ou solicita o preenchimento de senhas e informações cadastrais.</p>
            `,
        };

        // Enviar o e-mail e aguardar o resultado
        try {
            await transport.sendMail(mensagemContent);
        } catch (err) {
            console.log("Erro ao enviar email de recuperação de senha: ", err);
            res.status(500).json({
                message: `E-mail não enviado, tente novamente ou contate ${process.env.EMAIL_ADM}`,
            });
            return;
        }

        res.status(200).json({
            message: "E-mail enviado! Verifique sua caixa de entrada ou spam.",
        });
        return;

    } catch (error: any) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao recuperar senha!",
        });
        return;
    }
});

router.post("/validate-recover-password", async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            recoverPassword: yup.string()
                .trim()
                .required("A chave de recuperação é obrigatória!"),
            email: yup.string()
                .trim()
                .email("O campo email deve ser um email válido!")
                .required("O campo email é obrigatório!"),
        });

        // O validate retorna os dados já tratados (com trim aplicado)
        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);

        const user = await userRepository.findOneBy({ email: validatedData.email, recoverPassword: validatedData.recoverPassword });

        if (!user) {
            res.status(404).json({
                message: "Chave de recuperação de senha inválida!",
            });
            return;
        }

        res.status(200).json({
            message: "Chave de recuperação de senha válida!",
        });
        return;

    } catch (error: any) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Chave de recuperação de senha inválida!",
        });
        return;
    }
});



// Rota para atualizar a senha usando a chave de recuperação
router.put("/update-password", async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const schema = yup.object().shape({
            recoverPassword: yup.string()
                .trim()
                .required("A chave de recuperação é obrigatória!"),
            email: yup.string()
                .trim()
                .email("O campo email deve ser um email válido!")
                .required("O campo email é obrigatório!"),
            password: yup.string()
                .required("A senha é obrigatória!")
                .min(6, "A senha deve ter no mínimo 6 caracteres!"),
        });

        const validatedData = await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);

        const user = await userRepository.findOneBy({
            email: validatedData.email,
            recoverPassword: validatedData.recoverPassword,
        });

        if (!user) {
            res.status(404).json({
                message: "Chave de recuperação de senha inválida!",
            });
            return;
        }

        // A criptografia é feita pelo hook @BeforeUpdate da entidade User
        user.password = validatedData.password;
        user.recoverPassword = null;

        await userRepository.save(user);

        res.status(200).json({
            message: "Senha atualizada com sucesso!",
        });
        return;

    } catch (error: any) {
        if (error instanceof yup.ValidationError) {
            res.status(400).json({
                message: error.errors,
            });
            return;
        }

        res.status(500).json({
            message: "Erro ao atualizar senha!",
        });
        return;
    }
});

export default router;