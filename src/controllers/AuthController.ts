import express, { Request, Response } from "express";
import { AuthService } from "../services/AuthService";
import * as yup from "yup";
import { AppDataSource } from "../data-source";
import { User } from "../entity/Users";
import crypto from "crypto";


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


//rota para recuper senha
router.post("/recover-password", async (req: Request, res: Response) => {
    try {

        var data = req.body;

        const schema = yup.object().shape({
            urlRecoverPassword: yup.string()
                .trim()
                .required("O campo urlRecoverPassword é obrigatório!"),
            email: yup.string()
                .trim()
                .email("O campo email deve ser um email válido!")
                .required("O campo email é obrigatório!"),
        });

        await schema.validate(data, { abortEarly: false });

        const userRepository = AppDataSource.getRepository(User);

        const user = await userRepository.findOneBy({ email: data.email });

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

        res.status(200).json({
            message: "Token de recuperação de senha gerado com sucesso!",
            urlRecoverPassword: `${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}`,
            key: user.recoverPassword,
        });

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


export default router;