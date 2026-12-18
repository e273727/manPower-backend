-- Track formal contract period extensions for employees
CREATE TABLE "employee_contract_history" (
    "extension_id" SERIAL NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "previous_end_date" DATE,
    "new_end_date" DATE NOT NULL,
    "extension_months" INTEGER,
    "extension_reason" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" INTEGER NOT NULL,

    CONSTRAINT "employee_contract_history_pkey" PRIMARY KEY ("extension_id")
);

CREATE INDEX "idx_employee_contract_history_employee_id" ON "employee_contract_history"("employee_id");

ALTER TABLE "employee_contract_history" ADD CONSTRAINT "employee_contract_history_employee_id_fkey"
    FOREIGN KEY ("employee_id") REFERENCES "employee_master"("employee_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "employee_contract_history" ADD CONSTRAINT "employee_contract_history_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "user_manager"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
