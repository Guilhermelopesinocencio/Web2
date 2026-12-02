import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    BeforeInsert,
    BeforeUpdate,
    AfterLoad,
} from "typeorm";
import { Situation } from "./Situations";
import bcrypt from "bcryptjs";

@Entity("users")
export class User {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column()
    name!: string;

    @Column({ unique: true })
    email!: string;

    @Column()
    password!: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    recoverPassword!: string | null;

    @ManyToOne(() => Situation, (situation) => situation.users)
    @JoinColumn({ name: "situationId" })
    situation!: Situation;

    @Column({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
    createdAt!: Date;

    @Column({ type: "timestamp", default: () => "CURRENT_TIMESTAMP", onUpdate: "CURRENT_TIMESTAMP" })
    updatedAt!: Date;

    // Guarda a senha como veio do banco (não é uma coluna, não vai para o banco)
    private passwordOriginal?: string;

    // Roda logo após carregar o registro do banco
    @AfterLoad()
    guardarSenhaOriginal(): void {
        this.passwordOriginal = this.password;
    }

    // Só criptografa se a senha for nova ou tiver mudado
    @BeforeInsert()
    @BeforeUpdate()
    async hashPassword(): Promise<void> {
        if (this.password && this.password !== this.passwordOriginal) {
            this.password = await bcrypt.hash(this.password, 10);
            // Atualiza a referência para não re-hashear em um segundo save()
            this.passwordOriginal = this.password;
        }
    }

    // Método para verificar se a senha está correta
    async comparePassword(password: string): Promise<boolean> {
        return bcrypt.compare(password, this.password);
    }
}