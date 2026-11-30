import { AppDataSource } from "../data-source";
import { User } from "../entity/Users";
import jwt from "jsonwebtoken";



import dotenv from "dotenv";
dotenv.config();


export class AuthService {

    private userRepository = AppDataSource.getRepository(User);


    async login(email: string, password: string): Promise<{ id: number; name: string; email: string; token: string }> {
        //Buscar o usuário pelo email
        const user = await this.userRepository.findOne({ where: { email } });

        //se o usuario não existir, retornar erro
        if (!user) {
            throw new Error("Usuário ou Senha inválidos!");
        }
        // verificar se a senha está correta
        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            throw new Error("Usuário ou Senha inválidos!");
        }

        //gerar o token JWT
        // o token deve conter o id do usuário e o email, e deve expirar em 7 dias
        const token = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET as string,
            { expiresIn: "7d" }
        );
        //retornar os dados do usuário autenticado e junto com o tojen gerado
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            token: token
        };
    }

}
